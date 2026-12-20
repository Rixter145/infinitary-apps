import { statSync } from "node:fs";
import { expect } from "vitest";

/**
 * Asserts a file only its owner can read: POSIX mode 0600. Windows keeps no POSIX
 * modes (its owner-only access is an ACL, docs/windows-private-files.md), so there the
 * check stops at the file existing.
 */
export function expectOwnerOnlyFile(file: string): void {
  const stat = statSync(file);
  if (process.platform === "win32") return;
  expect(stat.mode & 0o777).toBe(0o600);
}
