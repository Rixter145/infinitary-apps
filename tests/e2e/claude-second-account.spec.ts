import { expect, test } from "@playwright/test";
import { scratchDir } from "../helpers/scratchDirs";
import { seedAccountRegistry, seedAccountStore } from "./accountFixtures";
import { launchSignedInClaude } from "./claudeAccount";
import { twoClaudeLoginsHome } from "./mockClaudeClient";

/**
 * Several Claude accounts, one config folder each: a signed-in folder on this
 * computer can be added beside the default login, and each account shows its
 * own email. `INFINITARY_CLAUDE_FOLDERS=1` offers the Windows path on the
 * system the journey runs on.
 */

const FIRST = "acct_claude_first";

test("a signed-in Claude folder is added as a second account with its own email", async () => {
  const userDataDir = scratchDir("infinitary-e2e-");
  const homeDir = scratchDir("infinitary-home-");
  seedAccountStore(userDataDir, "anthropic-claude", FIRST, { recursive: true, mode: 0o700 });
  seedAccountRegistry(userDataDir, [
    {
      id: FIRST,
      providerId: "anthropic-claude",
      kind: "subscription_oauth",
      label: "first@example.com",
      enabled: true,
      createdAt: Date.parse("2026-08-01T00:00:00Z"),
    },
  ]);
  const app = await launchSignedInClaude(FIRST, {
    // The first account runs on the Terminal's login, which adding a folder never changes.
    claudeLogin: "terminal",
    userDataDir,
    homeDir,
    // Windows reads the home folder from USERPROFILE, where the folder search must stay in scratch.
    env: {
      INFINITARY_CLAUDE_FOLDERS: "1",
      USERPROFILE: homeDir,
      // Both logins are made up: no allowance read of them reaches Anthropic.
      INFINITARY_CLAUDE_USAGE_URL: "http://127.0.0.1:9/usage",
    },
    withMockProvider: true,
    prepareHome: twoClaudeLoginsHome("first@example.com", ".claude-work", "work@example.com"),
  });
  try {
    await app.page.getByRole("button", { name: "Settings", exact: true }).click();
    await app.page.getByRole("tab", { name: "Intelligence" }).click();
    await app.page.locator('[data-connect-provider="anthropic-claude"]').click();

    const picker = app.page.locator("[data-connect-folders]");
    const found = picker.locator("[data-claude-folder]").filter({ hasText: "work@example.com" });
    await expect(found).toBeVisible({ timeout: 15_000 });
    await expect(picker.locator("[data-claude-folder-detail]")).toContainText(".claude-work");
    await found.click();

    const claudeAccounts = () =>
      app.page.evaluate(async () =>
        (await window.infinitary.accounts.list())
          .filter((account) => account.providerId === "anthropic-claude")
          .map(({ id, identity, connected, crewMayUse }) => ({
            id,
            identity,
            connected,
            crewMayUse,
          })),
      );
    await expect.poll(claudeAccounts, { timeout: 15_000 }).toEqual([
      { id: FIRST, identity: "first@example.com", connected: true, crewMayUse: true },
      {
        id: expect.stringMatching(/^acct_/),
        identity: "work@example.com",
        connected: true,
        crewMayUse: false,
      },
    ]);
    const [, added] = await claudeAccounts();
    await expect(app.page.locator(`[data-account-row="${FIRST}"]`)).toContainText(
      "first@example.com",
    );
    await expect(app.page.locator(`[data-account-row="${added?.id}"]`)).toContainText(
      "work@example.com",
    );
  } finally {
    await app.close();
  }
});
