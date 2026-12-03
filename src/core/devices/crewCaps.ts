import { cpus } from "node:os";
import type { CrewCapRow, CrewCapSetting } from "@shared/crewCap";
import type { DeviceSystem } from "@shared/devices";
import { CrewCap, type CrewCapJob, type CrewPresence } from "../placed/crewCap";
import { windowsCrewJob } from "../placed/windowsCrewJob";
import type { SettingsStore } from "../storage/settingsStore";

export type CrewCapsOptions = {
  settings: Pick<SettingsStore, "getCrewCap" | "setCrewCap">;
  /** Whether this computer is a Windows PC, which alone has a cap of its own. */
  windowsHere: boolean;
  /** This computer's presence and idle time; absent where the host reads none, and then it never caps. */
  presence?: CrewPresence | undefined;
  devices: () => readonly { id: string; system?: DeviceSystem | undefined }[];
  /** This computer's cap went on, changed or cleared. */
  capped: () => void;
  /** A work computer's setting changed: send it there without waiting for the next reading. */
  send: (deviceId: string) => void;
  /** The settings changed, whole. */
  changed: (rows: CrewCapRow[]) => void;
  job?: CrewCapJob;
};

/**
 * The home's processor caps (docs/heavy-runs.md, "While you use a Windows
 * PC"): it saves each Windows computer's setting, holds its own computer's
 * cap, and sends each work computer its own with the load order.
 */
export class CrewCaps {
  private readonly here: CrewCap | undefined;

  constructor(private readonly options: CrewCapsOptions) {
    if (options.windowsHere && options.presence) {
      this.here = new CrewCap({
        job: options.job ?? windowsCrewJob,
        presence: options.presence,
        processors: cpus().length,
        setting: () => options.settings.getCrewCap(null),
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
    if (deviceId === null) this.here?.read();
    else this.options.send(deviceId);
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

  /** The processors this computer's cap leaves for more crew work, while one holds. */
  room(): number | undefined {
    return this.here?.room();
  }

  dispose(): void {
    this.here?.dispose();
  }
}
