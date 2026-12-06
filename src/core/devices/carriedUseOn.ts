import { carriedUseOn } from "@shared/carriedAccountLimits";
import type { ComputerSignIns } from "@shared/signIns";
import type { CarriedPicks, SettingsStore } from "../storage/settingsStore";

/**
 * The retired project picks, held for accounts on other computers. A computer
 * saves its own accounts' Use on, so until it has, this home reads those
 * accounts as limited the way the picks left them: a project waits rather
 * than run on an account it never picked. Only the accounts a computer lists
 * the first time it is read here are carried; one added later is not.
 */
export class CarriedUseOn {
  constructor(
    private readonly settings: Pick<SettingsStore, "getCarriedPicks" | "setCarriedPicks">,
  ) {}

  /** A computer's sign-ins with each account still waiting shown limited. */
  overlay(deviceId: string, signIns: ComputerSignIns | null): ComputerSignIns | null {
    const waiting = signIns ? this.waiting(deviceId, signIns) : undefined;
    if (!signIns || !waiting || Object.keys(waiting).length === 0) return signIns;
    return {
      ...signIns,
      accounts: signIns.accounts.map((account) => {
        const useOn = waiting[account.id];
        return useOn && !account.useOn ? { ...account, useOn } : account;
      }),
    };
  }

  /**
   * What to send a computer that now takes Use on, from its own rows: each
   * waiting account it still reads on All projects. One it reads limited has
   * its Use on, and waits no longer. An empty list cannot be saved there, so
   * it stays held here until the person chooses.
   */
  toSend(deviceId: string, signIns: ComputerSignIns): [accountId: string, projects: string[]][] {
    const waiting = this.waiting(deviceId, signIns) ?? {};
    return signIns.accounts.flatMap((account): [string, string[]][] => {
      const useOn = waiting[account.id];
      if (!useOn) return [];
      if (account.useOn) {
        this.settle(deviceId, account.id);
        return [];
      }
      return useOn.length > 0 ? [[account.id, useOn]] : [];
    });
  }

  /** That computer saved a Use on for the account: nothing is held for it. */
  settle(deviceId: string, accountId: string): void {
    const carried = this.settings.getCarriedPicks();
    const waiting = carried?.computers[deviceId];
    if (!carried || !waiting?.[accountId]) return;
    delete waiting[accountId];
    this.settings.setCarriedPicks(carried);
  }

  private waiting(
    deviceId: string,
    signIns: ComputerSignIns,
  ): Record<string, string[]> | undefined {
    const carried: CarriedPicks | undefined = this.settings.getCarriedPicks();
    if (!carried) return undefined;
    const known = carried.computers[deviceId];
    if (known) return known;
    const first: Record<string, string[]> = {};
    for (const account of signIns.accounts) {
      if (account.useOn) continue;
      const useOn = carriedUseOn({ id: account.id }, carried.projects, carried.picks);
      if (useOn) first[account.id] = useOn;
    }
    carried.computers[deviceId] = first;
    this.settings.setCarriedPicks(carried);
    return first;
  }
}
