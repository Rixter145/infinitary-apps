import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));

/** The program file of each tool the local checks run through `pnpm exec`. */
const TOOLS: Record<string, string> = {
  biome: "node_modules/@biomejs/biome/bin/biome",
  eslint: "node_modules/eslint/bin/eslint.js",
  vitest: "node_modules/vitest/vitest.mjs",
};

/**
 * `pnpm exec <tool>` as a program Windows can start. pnpm is a .cmd shim there,
 * which Node refuses to spawn without a shell, and cmd.exe cuts a command line
 * at 8,191 characters, which a list of test files passes. So the tool's own
 * program runs under this Node instead.
 */
export function pnpmExec(
  command: string,
  args: readonly string[],
  platform: NodeJS.Platform = process.platform,
): [string, string[]] {
  const [exec, tool = "", ...rest] = args;
  const program = TOOLS[tool];
  if (platform !== "win32" || command !== "pnpm" || exec !== "exec" || !program)
    return [command, [...args]];
  return [process.execPath, [join(ROOT, program), ...rest]];
}
