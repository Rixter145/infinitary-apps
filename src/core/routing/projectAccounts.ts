/**
 * A project's account rule (docs/fleet.md, "A project's own accounts"): the
 * only accounts its work may use. The rule stands in for the
 * "Crew may use" switch, and no reading of it ever widens to another account:
 * an account that is gone stays in the rule and simply matches nothing.
 */
export type AllowedAccounts = ReadonlySet<string>;

/** Why a start that cannot wait, such as a review, opens on no account. */
// i18n-exempt: thrown as a refused start's Error, as every other refusal in starts.ts is.
export const RULE_REFUSED =
  'No account picked under "Accounts that may work here" for this project can take this task now, and it uses no other account. Check those accounts in Settings → Intelligence, or change the pick on the project\'s settings page.';

/** A project's saved rule as the accounts it allows; undefined when it has none. */
export function allowedBy(
  saved: readonly { id: string }[] | undefined,
): AllowedAccounts | undefined {
  return saved ? new Set(saved.map((account) => account.id)) : undefined;
}

export type ProjectAccounts = {
  of(repoId: string | null | undefined): AllowedAccounts | undefined;
  /** The rule over work under this id: a saved task's, or one named with `expect`. */
  ofTask(taskId: string): AllowedAccounts | undefined;
  /**
   * Names the project of an id that is asked about before its task is saved,
   * such as a review whose reviewer model is still being picked.
   */
  expect(taskId: string, repoId: string): void;
  /** Every rule as one comparable string, which a wait on the accounts reads. */
  state(): string;
};

export function projectAccounts(options: {
  repoOfTask: (taskId: string) => string | null | undefined;
  saved: (repoId: string) => readonly { id: string }[] | undefined;
  repoIds: () => readonly string[];
}): ProjectAccounts {
  const expected = new Map<string, string>();
  const of = (repoId: string | null | undefined) =>
    allowedBy(repoId ? options.saved(repoId) : undefined);
  return {
    of,
    ofTask: (taskId) => of(options.repoOfTask(taskId) ?? expected.get(taskId)),
    expect: (taskId, repoId) => void expected.set(taskId, repoId),
    state: () =>
      JSON.stringify(
        options.repoIds().flatMap((repoId) => {
          const allowed = of(repoId);
          return allowed ? [[repoId, ...allowed]] : [];
        }),
      ),
  };
}
