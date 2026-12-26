// Only what the test imports; the script itself is plain JavaScript.
export function installRunning(
  processes: { pid: number; parent: number; command: string; paths: string[] }[],
): boolean;
