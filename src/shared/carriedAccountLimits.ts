/**
 * The Use on an account needs to serve exactly what it served before: each
 * project that picked accounts, only its picks; every other project, any
 * account with "Crew may use" on. Undefined is All projects, which an account
 * with that switch off never gets.
 */
export function carriedUseOn(
  account: { id: string; crewMayUse?: boolean },
  projects: readonly string[],
  picks: Readonly<Record<string, readonly string[]>>,
): string[] | undefined {
  const crewOff = account.crewMayUse === false;
  const allowed = projects.filter((project) => picks[project]?.includes(account.id) ?? !crewOff);
  return !crewOff && allowed.length === projects.length ? undefined : allowed;
}
