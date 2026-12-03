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

export type CrewCapJob = {
  cap(share: number | null): boolean;
  usedMs(): number | null;
};

export type CrewCapOptions = {
  job: CrewCapJob;
  presence: CrewPresence;
  processors: number;
  setting: () => CrewCapSetting;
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
    const share =
      wanted.on && usingComputer(presence.presence(), presence.idle()) ? wanted.share : null;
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
    const first = this.samples[0];
    const last = this.samples.at(-1);
    const used =
      first && last && last.at > first.at ? (last.usedMs - first.usedMs) / (last.at - first.at) : 0;
    return Math.max(0, (this.share / 100) * this.options.processors - used);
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
