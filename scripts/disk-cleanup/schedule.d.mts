// Only what the test imports; the script itself is plain JavaScript.
export function startProblems(
  start: { at: number; running: boolean; queued?: boolean } | null,
  reportDir: string,
): string[];
export function busySkips(
  start: { at: number; running: boolean } | null,
  reportDir: string,
): string[];
export function compileLauncher(path: string): string[];
