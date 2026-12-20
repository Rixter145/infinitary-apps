import { panelSignInNames, stampPanelAccountLabels } from "@core/quota/panelAccountLabels";
import { panelNamed } from "@shared/panelSignIns";
import { panelQuotaSnapshot, type QuotaProviderView } from "@shared/quota";
import { describe, expect, it } from "vitest";

/**
 * The captain's standing ask for this fork: "I WANT the EMAIL as the heading
 * of the usage. In every update or thereafter, the account should be mapped to
 * the email". Upstream names a Claude account "Account N" for panels; a merge
 * of a newer release must keep each panel's heading the sign-in email
 * (docs/fork-checks.md, "Before a merge").
 */
const accounts = [
  { id: "acct_a", email: "first@example.com" },
  { id: "acct_b", email: "second@example.org" },
  { id: "acct_c", email: "third@example.net" },
];

const rows: QuotaProviderView[] = accounts.map((account) => ({
  provider: "claude",
  label: "Claude",
  accountId: account.id,
  accountLabel: account.email,
  account: account.email,
  status: "ok",
  stale: false,
  windows: [],
}));

describe("a panel's Claude account heading", () => {
  it("is the account's sign-in email in quota.snapshot, whatever the account's place", () => {
    const stamped = stampPanelAccountLabels(
      { generatedAt: "2026-12-19T00:00:00.000Z", fetchedAt: 1_797_000_000_000, providers: rows },
      accounts.map((account) => account.id),
    );
    expect(panelQuotaSnapshot(stamped)?.providers.map((row) => row.accountLabel)).toEqual(
      accounts.map((account) => account.email),
    );
  });

  it("stays the email in every other read a panel makes", () => {
    const signIns = accounts.map((account) => ({ label: account.email, identity: account.email }));
    const names = panelSignInNames(signIns.slice(0, 2), signIns.slice(2));
    const line = "Claude · second@example.org is spending credits; third@example.net answers";
    expect(panelNamed({ text: line }, names)).toEqual({ text: line });
  });
});
