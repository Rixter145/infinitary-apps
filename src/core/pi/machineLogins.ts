import { ANTIGRAVITY_PROVIDER_ID } from "@shared/antigravity";
import { HERE } from "@shared/deviceNames";
import { CLAUDE_PROVIDER_ID } from "@shared/providers";

/**
 * The providers whose accounts stand on the one login their vendor's
 * program keeps for the whole user, by the name their words use: Claude
 * Code's, and the installed Antigravity's (docs/antigravity-client.md). Each
 * has one account at most, and one sign-in running at a time.
 */
// i18n-exempt: product names, and the start of an Error the sign-in throws, as main's Claude one
const MACHINE_LOGINS: Readonly<Record<string, { name: string; aSignIn: string }>> = {
  [CLAUDE_PROVIDER_ID]: { name: "Claude", aSignIn: "A Claude sign-in" },
  [ANTIGRAVITY_PROVIDER_ID]: { name: "Antigravity", aSignIn: "An Antigravity sign-in" },
};

/** The one sign-in each machine-login provider may run at a time (`AccountVault`). */
export class MachineLogins {
  private readonly running = new Set<string>();

  /** Refuses connecting a second account to a provider that keeps one login. */
  refuseSecond(providerId: string, connected: number): void {
    const machine = MACHINE_LOGINS[providerId];
    if (machine && connected > 0) {
      throw new Error(`${machine.name} uses the login already on ${HERE.this}.`);
    }
  }

  /**
   * Holds the provider's one sign-in, or refuses a second while it runs.
   * Answers its release, or nothing for a provider with no machine login.
   */
  claim(providerId: string, folder?: string): (() => void) | undefined {
    const machine = MACHINE_LOGINS[providerId];
    if (!machine) return undefined;
    // A Claude account on its own folder signs in per folder: another
    // folder's sign-in does not hold this one up.
    const key = folder ? `${providerId}\0${folder}` : providerId;
    if (this.running.has(key)) {
      throw new Error(`${machine.aSignIn} is already in progress on ${HERE.this}.`);
    }
    this.running.add(key);
    return () => this.running.delete(key);
  }
}
