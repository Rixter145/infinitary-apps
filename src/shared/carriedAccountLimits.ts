/** A project as the carry reads it: Use on names projects, retired picks named repositories. */
export type CarriedProject = { id: string; repos: readonly string[] };

/**
 * The Use on an account needs after the retired settings: a repository that
 * picked accounts allowed only its picks, any other allowed an account with
 * "Crew may use" on. Use on cannot tell a project's repositories apart, so a
 * project is listed only while every one of them allowed the account, which
 * never widens a pick. Undefined is All projects, which an account with that
 * switch off never gets.
 */
export function carriedUseOn(
  account: { id: string; crewMayUse?: boolean },
  projects: readonly CarriedProject[],
  picks: Readonly<Record<string, readonly string[]>>,
): string[] | undefined {
  const crewOff = account.crewMayUse === false;
  const allowed = projects.filter((project) =>
    project.repos.length === 0
      ? !crewOff
      : project.repos.every((repo) => picks[repo]?.includes(account.id) ?? !crewOff),
  );
  if (!crewOff && allowed.length === projects.length) return undefined;
  return allowed.map((project) => project.id);
}
