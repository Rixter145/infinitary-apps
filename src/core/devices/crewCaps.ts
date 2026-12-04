import { cpus } from "node:os";
import type { CrewCapRow, CrewCapSetting } from "@shared/crewCap";
import type { DeviceSystem } from "@shared/devices";
import type { LoadAnswer } from "@shared/load";
import {
  CrewCap,
  type CrewCapJob,
  type CrewPresence,
  crewWorking,
  idleShare,
  otherCrewShares,
} from "../placed/crewCap";
import { windowsCrewJob } from "../placed/windowsCrewJob";
import type { SettingsStore } from "../storage/settingsStore";

export type CrewCapsOptions = {
  settings: Pick<SettingsStore, "getCrewCap" | "setCrewCap">;
  /** Whether this computer is a Windows PC, which alone has a cap of its own. */
  windowsHere: boolean;
  /** This computer's presence and idle time; absent where the host reads none, and then it never caps. */
  presence?: CrewPresence | undefined;
  devices: () => readonly {
    id: string;
    system?: DeviceSystem | undefined;
    /** It runs on this same computer, as another user. */
    onThisMac?: boolean | undefined;
  }[];
  inReach: (deviceId: string) => boolean;
  /** How many tasks have declared runs on this computer, waiting or running. */
  runs: () => number;
  /** This computer's cap went on, changed or cleared. */
  capped: () => void;
  /**
   * Send that computer its load order now: its setting changed, or it is another
   * user on this PC with a share asked or not yet given up, resent each second
   * because a share lapses unless sent again.
   */
  send: (deviceId: string) => void;
  /** The settings changed, whole. */
  changed: (rows: CrewCapRow[]) => void;
  job?: CrewCapJob;
  processors?: number;
};

/** Another user's crew on this PC: the share asked of it, the one it last took, and its work. */
type OtherCrew = {
  asked: number | null;
  took: number | null;
  runs: number;
  used: number;
  /** It answered without its use: it holds no cap, so no part is kept for it. */
  cannot: boolean;
};

/**
 * The home's processor caps (docs/heavy-runs.md, "While you use a Windows
 * PC"): it saves each Windows computer's setting, holds its own computer's
 * cap, and sends each work computer its own with the load order.
 */
export class CrewCaps {
  private readonly here: CrewCap | undefined;
  private readonly others = new Map<string, OtherCrew>();
  private readonly processors: number;

  constructor(private readonly options: CrewCapsOptions) {
    this.processors = options.processors ?? cpus().length;
    if (options.windowsHere && options.presence) {
      this.here = new CrewCap({
        job: options.job ?? windowsCrewJob,
        presence: options.presence,
        processors: this.processors,
        setting: () => options.settings.getCrewCap(null),
        hold: (own, reading) => this.share(own, reading),
        changed: options.capped,
      });
      this.here.start();
    }
  }

  rows(): CrewCapRow[] {
    const ids: (string | null)[] = [
      ...(this.options.windowsHere ? [null] : []),
      ...this.options
        .devices()
        .filter((device) => device.system === "windows")
        .map((device) => device.id),
    ];
    return ids.map((deviceId) => ({ deviceId, ...this.options.settings.getCrewCap(deviceId) }));
  }

  set({ deviceId, on, share }: CrewCapRow): CrewCapRow[] {
    if (!this.rows().some((row) => row.deviceId === deviceId))
      throw new Error("Only a Windows computer has a processor limit for crew work.");
    this.options.settings.setCrewCap(deviceId, { on, share });
    // This computer's part and another user's on this PC move with either's row.
    this.here?.read();
    if (deviceId !== null) this.options.send(deviceId);
    const rows = this.rows();
    this.options.changed(rows);
    return rows;
  }

  /** What a work computer's load order carries; absent for any other system. */
  orderFor(deviceId: string): CrewCapSetting | undefined {
    return this.rows().some((row) => row.deviceId === deviceId)
      ? this.options.settings.getCrewCap(deviceId)
      : undefined;
  }

  /** The share another user's crew on this PC may take now; absent for any other computer. */
  followFor(deviceId: string): { share: number | null } | undefined {
    if (!this.here || !this.onThisPc().includes(deviceId)) return undefined;
    return { share: this.others.get(deviceId)?.asked ?? null };
  }

  /** Another user's crew on this PC answered an order that asked `sent` of it. */
  followed(deviceId: string, sent: number | null, answer: LoadAnswer): void {
    const crew = this.others.get(deviceId);
    if (!crew) return;
    crew.cannot = answer.crewUsed === undefined;
    crew.took = crew.cannot ? null : sent;
    crew.runs = answer.runs.length;
    crew.used = answer.crewUsed ?? 0;
  }

  private onThisPc(): string[] {
    return this.options
      .devices()
      .filter((device) => device.system === "windows" && device.onThisMac === true)
      .map((device) => device.id);
  }

  /**
   * Another user's session on this PC never sees this person's input, so this
   * reading is theirs too: ask each such crew to hold its part of this
   * computer's share, and answer the part left here. With this computer's
   * limit off, each is held to its own row's share.
   */
  private share(own: number | null, reading: { using: boolean; used: number }): number | null {
    const reached = this.onThisPc().filter((id) => this.options.inReach(id));
    for (const id of this.others.keys()) if (!reached.includes(id)) this.others.delete(id);
    const crews = reached.map((id) => {
      let crew = this.others.get(id);
      if (!crew) {
        crew = { asked: null, took: null, runs: 0, used: 0, cannot: false };
        this.others.set(id, crew);
      }
      return { id, crew, setting: this.options.settings.getCrewCap(id) };
    });
    const limited = reading.using ? crews.filter((c) => c.setting.on && !c.crew.cannot) : [];
    const parts =
      own === null
        ? limited.map((c) => c.setting.share)
        : otherCrewShares(
            own,
            crewWorking(this.options.runs(), reading.used, own, this.processors),
            limited.map((c) => ({
              working: crewWorking(c.crew.runs, c.crew.used, own, this.processors),
              most: c.setting.share,
            })),
          );
    for (const each of crews) {
      const at = limited.indexOf(each);
      each.crew.asked = at < 0 ? null : (parts[at] ?? null);
      // Sent on every reading while a share is asked, since it lapses there; then until the end is taken.
      if (each.crew.asked !== null || each.crew.took !== null) this.options.send(each.id);
    }
    if (own === null) return null;
    // Until a crew takes a smaller part, the larger one it holds is not free here.
    const taken = limited.reduce(
      (sum, c) => sum + Math.max(c.crew.asked ?? 0, c.crew.took ?? 0),
      0,
    );
    return Math.max(idleShare(own), own - taken);
  }

  /** The processors this computer's cap leaves for more crew work, while one holds. */
  room(): number | undefined {
    return this.here?.room();
  }

  dispose(): void {
    this.here?.dispose();
  }
}
