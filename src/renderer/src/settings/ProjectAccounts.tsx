import type { AccountView } from "@shared/accounts";
import * as m from "@shared/i18n/messages.generated";
import { catalogEntry } from "@shared/providers";
import type { RepoView } from "@shared/repos";
import { type DeviceSignIns, signInPlace, wordedPlace } from "@shared/signIns";
import { useEffect, useState } from "react";
import { Button, GroupedChecks } from "../design";

/**
 * The connected accounts a project can pick from, or undefined while they are
 * read. Read again when the project's rule changes, so a pick is offered
 * against the accounts connected now.
 */
export function useProjectAccounts(repo: RepoView): AccountView[] | undefined {
  const [accounts, setAccounts] = useState<AccountView[]>();
  const rule = repo.allowedAccounts?.map((account) => account.id).join("\n");
  useEffect(() => {
    let current = true;
    void rule;
    window.infinitary.accounts.list().then(
      (list) => {
        if (current) setAccounts(list);
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [rule]);
  return accounts;
}

export type OfferedAccount = { id: string; label: string };

/**
 * What a project can pick: this computer's accounts, then each running
 * computer's own, named with it. An account of the rule that nobody holds
 * counts as removed only once every computer has said what it holds; until
 * then it stays offered under its saved name, so saving the pick keeps it.
 */
export function offeredAccounts(
  repo: RepoView,
  accounts: readonly AccountView[],
  computers: readonly DeviceSignIns[],
): OfferedAccount[] {
  const held = new Map<string, { account: AccountView; at?: string }>();
  for (const account of accounts) held.set(account.id, { account });
  for (const computer of computers) {
    const at = wordedPlace(signInPlace(computer)).who;
    for (const account of computer.signIns?.accounts ?? [])
      if (!held.has(account.id)) held.set(account.id, { account, at });
  }
  const named = [...held.values()].map(({ account, at }) => ({
    account,
    label: at ? `${account.label} · ${at}` : account.label,
  }));
  const offered = named.map(({ account, label }) => ({
    id: account.id,
    // Two providers can name their account by one email.
    label:
      named.filter((other) => other.label === label).length > 1
        ? `${label} · ${catalogEntry(account.providerId)?.name ?? account.providerId}`
        : label,
  }));
  if (computers.some((computer) => !computer.signIns))
    for (const account of repo.allowedAccounts ?? [])
      if (!held.has(account.id)) offered.push({ id: account.id, label: account.label });
  return offered;
}

/**
 * Settings → Projects' Accounts that may work here (docs/fleet.md, "A
 * project's own accounts"). A removed account stays in the saved rule, so
 * the project can say it went and never widens on its own.
 */
export function ProjectAccounts({
  repo,
  offered,
  onChange,
}: {
  repo: RepoView;
  offered: OfferedAccount[];
  onChange: (ids: string[]) => void;
}) {
  const rule = repo.allowedAccounts ?? [];
  const connected = new Set(offered.map((account) => account.id));
  const removed = rule.filter((account) => !connected.has(account.id));
  return (
    <div
      data-project-accounts=""
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-2)",
        padding: "10px 0",
        borderTop: "1px solid var(--line-1)",
      }}
    >
      <div>
        <div style={{ fontSize: "var(--text-sm)", fontWeight: 500, color: "var(--fg-1)" }}>
          {m.settingsProjectsAccountsTitle()}
        </div>
        <div style={{ fontSize: "var(--text-xs)", color: "var(--fg-3)" }}>
          {m.settingsProjectsAccountsDescription()}
        </div>
      </div>
      {offered.length > 0 && (
        <div>
          <GroupedChecks
            name={m.settingsProjectsAccountsTitle()}
            values={rule.map((account) => account.id)}
            options={offered.map((account) => ({ value: account.id, label: account.label }))}
            onChange={onChange}
          />
        </div>
      )}
      {removed.length > 0 && (
        <div
          role="status"
          data-project-accounts-removed=""
          style={{ fontSize: "var(--text-xs)", color: "var(--warn)" }}
        >
          {removed.map((account) => (
            <div key={account.id}>
              {m.settingsProjectsAccountsRemoved({ account: account.label })}
            </div>
          ))}
          {removed.length === rule.length && (
            <>
              <div>{m.settingsProjectsAccountsNoneLeft()}</div>
              <Button
                variant="secondary"
                size="sm"
                data-project-accounts-every=""
                style={{ marginTop: "var(--space-2)" }}
                onClick={() => onChange([])}
              >
                {m.settingsProjectsAccountsUseEvery()}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
