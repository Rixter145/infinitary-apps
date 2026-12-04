import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Idle, Presence } from "@shared/channels/shell";
import { type CrewCapSetting, crewCapSettingSchema, DEFAULT_CREW_CAP } from "@shared/crewCap";

/**
 * When the crew's programs on a Windows computer carry the processor cap,
 * and what the cap leaves the load line (docs/heavy-runs.md, "While you use
 * a Windows PC").
 */

/** This long after the last key or mouse move, nobody is using the computer. */
export const CREW_CAP_IDLE_SECONDS = 120;
/** How often presence and the crew's use are read. */
const READ_EVERY_MS = 1_000;
/** The span the crew's processor use is averaged over. */
const USE_SPAN_MS = 3_000;
/** A crew with no work keeps this part of a limit it shares, room for work it starts to show in. */
const IDLE_PART = 1 / 8;
/** Processors a crew's programs use before they count as work, where its idle part is not smaller. */
const WORKING_PROCESSORS = 0.5;
/** How long a share the home sent holds without being sent again. */
const FOLLOWED_MS = 10_000;

export type CrewPresence = {
  presence(): Presence;
  idle(): Idle;
  listen(listener: (presence: Presence) => void): () => void;
};

/**
 * Whether the person is using the computer: it can be watched, it is not
 * locked, dark, on its screen saver or in another session, and a key or
 * mouse moved within the last two minutes.
 */
export function usingComputer(presence: Presence, idle: Idle): boolean {
  return presence.watched && !presence.away && idle.seconds < CREW_CAP_IDLE_SECONDS;
}

/** The percent of all processors an idle crew keeps of a limit of `share` percent. */
export function idleShare(share: number): number {
  return share * IDLE_PART;
}

/** Whether a crew sharing a limit has work: a declared run, or programs using processor time. */
export function crewWorking(
  runs: number,
  used: number,
  share: number,
  processors: number,
): boolean {
  // At most half the idle part, so a crew held to it on a small computer can still show work.
  const idleProcessors = (idleShare(share) / 100) * processors;
  return runs > 0 || used >= Math.min(WORKING_PROCESSORS, idleProcessors / 2);
}

/**
 * The parts of one limit that other users' crews on this PC get, of `share`
 * percent for them all. Crews with work divide it evenly after each idle one
 * keeps a small part; with none working, all divide it evenly. No crew gets
 * more than `most`, its own row's share. The home's crew has the rest.
 */
export function otherCrewShares(
  share: number,
  homeWorking: boolean,
  others: readonly { working: boolean; most: number }[],
): number[] {
  const crews = others.length + 1;
  const working = others.filter((other) => other.working).length + (homeWorking ? 1 : 0);
  const idle = idleShare(share);
  const even = working === 0 ? share / crews : (share - idle * (crews - working)) / working;
  return others.map((other) => Math.min(other.most, working === 0 || other.working ? even : idle));
}

/**
 * The share a home on this same PC last said this user's crew may take while
 * its person uses the PC: another user's session never sees that input. It
 * lapses unless sent again, so a home that quit leaves no limit behind.
 */
export class FollowedShare {
  private sent: { share: number; until: number } | undefined;

  constructor(private readonly now: () => number = () => performance.now()) {}

  set(share: number | null): void {
    this.sent = share === null ? undefined : { share, until: this.now() + FOLLOWED_MS };
  }

  /** The tighter of this user's own share and the home's, or whichever there is. */
  hold(own: number | null): number | null {
    if (!this.sent || this.now() >= this.sent.until) return own;
    return own === null ? this.sent.share : Math.min(own, this.sent.share);
  }
}

export type CrewCapJob = {
  cap(share: number | null): boolean;
  usedMs(): number | null;
};

export type CrewCapOptions = {
  job: CrewCapJob;
  presence: CrewPresence;
  processors: number;
  setting: () => CrewCapSetting;
  /**
   * The share to hold where another crew on this PC bears on it, from the share
   * this computer's own setting and reading ask for.
   */
  hold?: (own: number | null, reading: { using: boolean; used: number }) => number | null;
  /** The cap went on, changed or cleared. */
  changed?: () => void;
  /** Milliseconds that only move forward. */
  now?: () => number;
};

/**
 * A work computer's copy of the setting its home last sent, so its cap
 * holds while the home is out of reach and from its next start.
 */
export class CrewCapFile {
  private setting: CrewCapSetting;

  constructor(private readonly file: string) {
    try {
      this.setting = crewCapSettingSchema.parse(JSON.parse(readFileSync(file, "utf8")));
    } catch {
      this.setting = DEFAULT_CREW_CAP;
    }
  }

  get(): CrewCapSetting {
    return this.setting;
  }

  /** True when the setting differs from the one held. */
  set(next: CrewCapSetting): boolean {
    if (next.on === this.setting.on && next.share === this.setting.share) return false;
    this.setting = next;
    try {
      mkdirSync(dirname(this.file), { recursive: true, mode: 0o700 });
      const temporary = `${this.file}.new`;
      writeFileSync(temporary, JSON.stringify(next), { mode: 0o600 });
      renameSync(temporary, this.file);
    } catch {
      // The home sends it again with every reading; only a restart out of its reach would miss it.
    }
    return true;
  }
}

export class CrewCap {
  private share: number | null = null;
  private samples: { at: number; usedMs: number }[] = [];
  private timer: ReturnType<typeof setInterval> | undefined;
  private unlisten: (() => void) | undefined;
  private readonly now: () => number;

  constructor(private readonly options: CrewCapOptions) {
    this.now = options.now ?? (() => performance.now());
  }

  start(): void {
    if (this.timer) return;
    this.unlisten = this.options.presence.listen(() => this.read());
    this.timer = setInterval(() => this.read(), READ_EVERY_MS);
    this.timer.unref?.();
    this.read();
  }

  /** Set or clear the cap by what presence and the setting say now. */
  read(): void {
    const { job, presence, setting } = this.options;
    const wanted = setting();
    const using = usingComputer(presence.presence(), presence.idle());
    const own = wanted.on && using ? wanted.share : null;
    const share = this.options.hold ? this.options.hold(own, { using, used: this.used() }) : own;
    if (share !== null) this.sample();
    else this.samples = [];
    // A refusal leaves `share` as it was, so the next reading asks again.
    if (share === this.share || !job.cap(share)) return;
    this.share = share;
    this.options.changed?.();
  }

  private sample(): void {
    const usedMs = this.options.job.usedMs();
    if (usedMs === null) return;
    const at = this.now();
    this.samples.push({ at, usedMs });
    // One sample at or before the span's start stays, to measure the whole span from.
    while (this.samples.length > 2 && (this.samples[1]?.at ?? at) <= at - USE_SPAN_MS)
      this.samples.shift();
  }

  /**
   * The processors the cap leaves for more crew work: its share of them all,
   * less what the crew's programs already use. Undefined while no cap holds.
   */
  room(): number | undefined {
    if (this.share === null) return undefined;
    return Math.max(0, (this.share / 100) * this.options.processors - this.used());
  }

  /** The processors the crew's programs used over the last few seconds of a cap; 0 where unread. */
  used(): number {
    const first = this.samples[0];
    const last = this.samples.at(-1);
    return first && last && last.at > first.at
      ? (last.usedMs - first.usedMs) / (last.at - first.at)
      : 0;
  }

  /** Stop watching and leave no cap on programs that outlive this one. */
  dispose(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    this.unlisten?.();
    this.unlisten = undefined;
    if (this.share !== null && this.options.job.cap(null)) this.share = null;
  }
}
