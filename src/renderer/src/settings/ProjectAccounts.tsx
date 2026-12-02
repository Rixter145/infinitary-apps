import type { AccountView } from "@shared/accounts";
import * as m from "@shared/i18n/messages.generated";
import { catalogEntry } from "@shared/providers";
import type { RepoView } from "@shared/repos";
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

/**
 * Settings → Projects' Accounts that may work here (docs/fleet.md, "A
 * project's own accounts"). A removed account stays in the saved rule, so
 * the project can say it went and never widens on its own.
 */
export function ProjectAccounts({
  repo,
  accounts,
  onChange,
}: {
  repo: RepoView;
  accounts: AccountView[];
  onChange: (ids: string[]) => void;
}) {
  const rule = repo.allowedAccounts ?? [];
  const connected = new Set(accounts.map((account) => account.id));
  const removed = rule.filter((account) => !connected.has(account.id));
  // Two providers can name their account by one email.
  const shared = (label: string) =>
    accounts.filter((account) => account.label === label).length > 1;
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
      {accounts.length > 0 && (
        <div>
          <GroupedChecks
            name={m.settingsProjectsAccountsTitle()}
            values={rule.map((account) => account.id)}
            options={accounts.map((account) => ({
              value: account.id,
              label: shared(account.label)
                ? `${account.label} · ${catalogEntry(account.providerId)?.name ?? account.providerId}`
                : account.label,
            }))}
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
