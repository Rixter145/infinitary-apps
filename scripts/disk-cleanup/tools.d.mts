// Only what the test imports; the script itself is plain JavaScript.
export function cleanCaches(
  caches: { tool: string; command?: string[] }[],
  context: {
    deleting: boolean;
    processes: () => { pid: number; parent: number; command: string; paths: string[] }[];
  },
): { what: string; outcome: string; detail?: string }[];
