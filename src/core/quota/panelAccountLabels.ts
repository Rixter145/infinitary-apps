import * as m from "@shared/i18n/messages.generated";
import type { PanelSignInName } from "@shared/panelSignIns";
import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import { type QuotaProviderView, type QuotaSnapshotView, servedProviderOf } from "@shared/quota";

/**
 * What a panel, a card and the published views call each account
 * (`QuotaProviderView.panelAccountLabel`; docs/personal-panels.md, "The
 * app's own data: the reads a panel declares"). A Claude account is named by
 * its sign-in email, as the person asked: the Usage panel's heading is the
 * email, never "Account 1/2/3". The row's `accountLabel` holds the email
 * the client reports (or the vault's label before it has said). A Claude
 * row whose account the vault no longer lists gets no name, and one with
 * no label is named by its place among the vault's Claude accounts, in the
 * order Settings lists them. Every other row keeps its `accountLabel`.
 * tests/fork-panel-sign-ins.test.ts guards this against upstream merges.
 */
export function stampPanelAccountLabels(
  snapshot: QuotaSnapshotView,
  claudeAccountIds: readonly string[],
): QuotaSnapshotView {
  return {
    ...snapshot,
    providers: snapshot.providers.map((row) => stampRow(row, claudeAccountIds)),
  };
}

function stampRow(row: QuotaProviderView, claudeAccountIds: readonly string[]): QuotaProviderView {
  const { panelAccountLabel: _was, ...rest } = row;
  if (servedProviderOf(row.provider) !== CLAUDE_PROVIDER_ID) {
    return row.accountLabel === undefined ? rest : { ...rest, panelAccountLabel: row.accountLabel };
  }
  const place = row.accountId === undefined ? -1 : claudeAccountIds.indexOf(row.accountId);
  if (place < 0) return rest;
  return { ...rest, panelAccountLabel: row.accountLabel ?? placeName(place) };
}

function placeName(place: number): string {
  return m.accountsPanelPlace({ number: String(place + 1) });
}

type PanelComputerAccount = NonNullable<QuotaSnapshotView["panelComputerAccounts"]>[number];

/**
 * The names of the accounts of the computers that run work
 * (`QuotaSnapshotView.panelComputerAccounts`), each by its label there, which
 * for a Claude account is its sign-in email. Those `earlier` kept stay
 * listed, so usage already booked keeps its name while its computer is out
 * of reach or once the account is removed. An id of `homeAccountIds` is left
 * to this computer's own row.
 */
export function panelComputerAccounts(
  there: readonly { id: string; label: string }[],
  homeAccountIds: readonly string[],
  earlier: readonly PanelComputerAccount[] = [],
): PanelComputerAccount[] {
  const named = new Map(earlier.map((account) => [account.accountId, account.label]));
  for (const account of there) named.set(account.id, account.label);
  for (const id of homeAccountIds) named.delete(id);
  return [...named].map(([accountId, label]) => ({ accountId, label }));
}

/** A Claude account as a vault lists it: its label, and the email its client last reported. */
type ClaudeSignIn = { label: string; identity?: string | undefined };

/**
 * The name each Claude sign-in email goes by in the published views' lines
 * (`QuotaSnapshotView.panelSignInNames`): the email itself, so a line that
 * says an account's sign-in keeps saying it. The vault's label and the email
 * its client reports both name an account; the sign-ins of computers that
 * run work and those `earlier` kept stay listed, so the list still holds a
 * removed account's email. A sign-in is a string holding "@": the vault's
 * own words for a Claude account it has no email for are no one's.
 */
export function panelSignInNames(
  here: readonly ClaudeSignIn[],
  there: readonly ClaudeSignIn[],
  earlier: readonly PanelSignInName[] = [],
): PanelSignInName[] {
  const named = new Map<string, PanelSignInName>();
  for (const signIn of [...here, ...there].flatMap(signInsOf))
    if (!named.has(signIn.toLowerCase())) named.set(signIn.toLowerCase(), { signIn, name: signIn });
  for (const entry of earlier)
    if (!named.has(entry.signIn.toLowerCase()))
      named.set(entry.signIn.toLowerCase(), { signIn: entry.signIn, name: entry.signIn });
  return [...named.values()];
}

function signInsOf(account: ClaudeSignIn): string[] {
  return [account.label, account.identity ?? ""].filter((text) => text.includes("@"));
}
