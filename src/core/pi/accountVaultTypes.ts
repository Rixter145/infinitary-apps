import type { CredentialKind } from "@shared/accounts";
import type { CutOffClass } from "@shared/authFailure";
import type { AccountBackend } from "../accounts/accountBackend";
import type { CredentialStamp } from "../accounts/credentialHealth";
import type { ClaudeFoldersOptions } from "./claudeFolderAccounts";
import type { ModelHold } from "./modelHolds";
import type { PiAccountBackend } from "./piAccountBackend";

export type AccountRecord = {
  id: string;
  providerId: string;
  kind: CredentialKind;
  label: string;
  enabled: boolean;
  createdAt: number;
  lastConnectedAt?: number;
  /** Round-robin cursor for selection among unknown-quota accounts. */
  lastSelectedAt?: number;
  /**
   * The login its store last named (`CredentialStamp.login`), for a backend
   * that can say: a different one later is a changed login (`onLoginChange`).
   */
  login?: string;
  /** A Claude row's last seen login, as `claudeSignInKey` names it. */
  signInKey?: string;
  /** The name of its vault folder where that is not its id: an account that came back. */
  storeId?: string;
  /** A Claude row's config folder: absolute when adopted, else relative to its vault folder. */
  configFolder?: string;
  /**
   * Whether crew work may use this Claude account. Absent is yes, as on the
   * default login; an added account starts at false (docs/claude-client.md,
   * "Several accounts").
   */
  crewMayUse?: boolean;
  /**
   * A typed cut-off standing on this account (`noteCutOff`). Absent on a row
   * written before it existed, which is simply no cut-off.
   */
  cutOff?: AccountCutOff;
  /** One model's spent allowances (`./modelHolds`); absent is none, as on an older row. */
  modelHolds?: Record<string, ModelHold>;
  /**
   * Keep going on credits (docs/quota.md): once the allowance is spent, the
   * account keeps serving on its provider's credits. Absent is off, as on a
   * row written before it existed.
   */
  keepGoingOnCredits?: boolean;
  /**
   * Use saved resets on their own (docs/quota.md "Saved resets on their
   * own"): with work waiting on the account's spent Codex allowance,
   * Infinitary may use one of its saved resets without a click. Absent is
   * off, as on a row written before it existed.
   */
  useSavedResets?: boolean;
  /**
   * The captain tried a spent allowance anyway (`tryPastSpent`): the
   * account goes by its provider's answers, not its allowance reading,
   * until the provider refuses it again or the store names another login.
   * The client can answer on a login the store does not name, such as a
   * token its launcher passes, and only the provider sees that one.
   */
  goesByAnswers?: boolean;
  /**
   * The attempt to use one of the account's saved Codex resets that Codex
   * has not answered clearly yet (docs/codex-client.md): its key is sent
   * again on the next try, so a lost answer never uses a second reset.
   */
  savedResetAttempt?: { key: string; creditId?: string };
};

/**
 * A cut-off recorded on an account (the cut-off contract, docs/quota.md
 * "Typed cut-offs"): the class a session observed, when, and the stamp -
 * the login and client it was seen under - so it clears only when a fact
 * changes, never on a timer:
 *
 * - `no_headroom` at `resetsAt`;
 * - `signed_out` when the store's credential is written again (a new
 *   sign-in; a dead login cannot renew itself), names another login, or the
 *   provider accepts that same login again (`noteAccepted`: a good allowance
 *   reading, a turn that succeeded, or the row's Sign in);
 * - `refused` when the store names another login, the client's version
 *   changes, or the captain says "Try Claude again" (`tryAgain`). A live
 *   credential renews itself routinely, so a rewrite alone is not a changed
 *   login for a refusal.
 *
 * A stamp part the note could not see is adopted from the next read that
 * does, never counted as a change.
 */
export type AccountCutOff = {
  class: CutOffClass;
  /** When it was observed, epoch ms. */
  since: number;
  /** When a spent allowance returns, epoch ms (`no_headroom` only). */
  resetsAt?: number;
  /**
   * The lowest percent left the sensor read since a spent allowance was
   * observed (`noteCutOff`, then `noteReading`): a later reading that shows
   * more ends the hold early, as after a top-up or a reset the vendor gave
   * back before the one it named.
   */
  leftPercent?: number;
  stamp: CredentialStamp;
};

/** What the sensor showed when a spent allowance was held (`noteCutOff`). */
export type HoldSeen = { leftPercent?: number; creditsLeft?: number };

export type AccountVaultOptions = {
  /** The Pi backend, named because in-process Pi has extra reach (runtimes). */
  pi?: PiAccountBackend;
  /** Every other registered backend. Pi alone is the phases 1-6 shape. */
  backends?: AccountBackend[];
  /**
   * The models a non-Pi account serves. Pi accounts report their own
   * availability from their runtime; Claude has no in-process catalog, so
   * its models come from the account's last successful catalog read, else
   * its module's shipped list (docs/model-lists.md). Each carries the name
   * that list gives it, which the Models board shows until the quota
   * catalog names it.
   */
  modelsForAccount?: (account: {
    accountId: string;
    providerId: string;
  }) => { provider: string; id: string; name?: string }[];
  /**
   * The account's own model list, when a successful read of it is in hand:
   * a Pi account then serves only the catalog ids it names. Undefined means
   * no filter - the Pi catalog as it is (docs/model-lists.md).
   */
  piModelFilter?: (accountId: string) => ReadonlySet<string> | undefined;
  /** The clock a cut-off is stamped and cleared by; production is `Date.now`. */
  now?: () => number;
  /**
   * Called before a sign-in or sign-out rewrites an account's store: the
   * Firstmate's seat stays off that account, and lets go of a client that
   * holds its store, until the returned release (W1 S9).
   */
  holdSeat?: (accountId: string) => Promise<() => void>;
  /**
   * Signs the Codex CLI out of an account's Codex home before the account
   * is removed (docs/codex-client.md); best effort, since removing the
   * folder is the guarantee.
   */
  signOutCodex?: (home: string) => Promise<void>;
  /** Claude accounts beyond the default login (`claudeFolderAccounts.ts`). */
  claudeFolders?: ClaudeFoldersOptions;
};
