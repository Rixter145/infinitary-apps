import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { captainTurn, renderWake } from "../../src/core/orchestrator/wakes";
import { catalogRefreshesSettled } from "../../src/core/pi/modelRuntime";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { seedAccountAuth, seedAccountRegistry, seedAccountStore } from "./accountFixtures";
import { waitForFirstmateIdle } from "./crew";
import { type LaunchedApp, launchApp } from "./launch";
import { MOCK_PROVIDER_ID, mockModelsJson } from "./mockModels";
import { projectLine, projectSettings } from "./projects";
import { promptInput } from "./prompt";
import { served } from "./providerRequest";
import { seedQuotaFixture } from "./quotaFixtures";
import { readSavedData } from "./savedData";
import { starterFor } from "./starters";
import { focusOn, pressKey, pressWindowKey, typeInto } from "./windowKeys";

/**
 * A project's own accounts (docs/fleet.md, "A project's own accounts"): the
 * person picks, by keys, which connected accounts may work on a project, and
 * the next task of that project starts on a picked one.
 *
 * Two disposable API keys answer at the stand-in. The pick changes between the
 * two tasks, so no account the crew would choose on its own serves both.
 */

const GROK = starterFor("xai", "medium");
const ADAM = "acct_adam";
const VERO = "acct_vero";

const apps: LaunchedApp[] = [];
test.afterEach(async () => {
  await catalogRefreshesSettled();
  for (const app of apps.splice(0)) await app.close();
});

function seedTwoKeys(userDataDir: string): void {
  const accounts = [
    { id: ADAM, label: "Adam", createdAt: 1 },
    { id: VERO, label: "Vero", createdAt: 2 },
  ];
  for (const account of accounts) {
    seedAccountStore(userDataDir, "xai", account.id);
    seedAccountAuth(userDataDir, "xai", account.id, {
      xai: { type: "api_key", key: "disposable-key" },
    });
  }
  seedAccountRegistry(
    userDataDir,
    accounts.map((account) => ({ ...account, providerId: "xai", kind: "api_key", enabled: true })),
  );
}

/** The stand-in's models, with Grok's crew model answering there too. */
function grokModels(port: number): string {
  const config = JSON.parse(mockModelsJson(port));
  config.providers.xai = {
    ...config.providers[MOCK_PROVIDER_ID],
    models: [{ id: GROK, name: "Mock Grok", input: ["text", "image"] }],
  };
  return JSON.stringify(config);
}

async function home(): Promise<LaunchedApp> {
  process.env.PI_OFFLINE = "1";
  const userDataDir = scratchDir("infinitary-e2e-project-accounts-");
  seedTwoKeys(userDataDir);
  const quota = join(userDataDir, "quota");
  const generatedAt = new Date().toISOString();
  seedQuotaFixture(
    quota,
    { generatedAt, providers: [] },
    {
      generatedAt,
      models: [{ provider: "grok", id: GROK, label: "Mock Grok", effectivePercentRemaining: 80 }],
    },
  );
  const app = await launchApp({
    userDataDir,
    withMockProvider: true,
    modelsJson: grokModels,
    env: { INFINITARY_QUOTA_FIXTURE_DIR: quota },
  });
  apps.push(app);
  return app;
}

function website(): string {
  const dir = join(scratchDir("infinitary-e2e-project-accounts-repo-"), "website");
  const git = (args: string[]) => execFileSync("git", args, { cwd: dir });
  execFileSync("git", ["init", "--quiet", "--initial-branch=main", dir]);
  writeFileSync(join(dir, "README.md"), "# website\n");
  git(["add", "-A"]);
  git(["-c", "user.name=E2E", "-c", "user.email=e2e@localhost", "commit", "-qm", "start"]);
  return dir;
}

/** Checks or clears accounts in the project's settings, reached and left by keys. */
async function pick(app: LaunchedApp, repoId: string, toggle: string[]): Promise<void> {
  const { page } = app;
  await pressWindowKey(app.app, ",", ["meta"]);
  const projectsTab = page.locator('[role="tab"][id$="-tab-projects"]');
  await focusOn(projectsTab);
  await pressKey(projectsTab, "Enter");
  const line = projectLine(page, repoId).getByRole("button");
  await pressKey(line, "Enter");
  const accounts = projectSettings(page, repoId).getByRole("group", {
    name: m.settingsProjectsAccountsTitle(),
  });
  for (const label of toggle) {
    const box = accounts.getByRole("checkbox", { name: label });
    const was = await box.isChecked();
    await focusOn(box);
    await pressKey(box, " ");
    await expect(box).toBeChecked({ checked: !was });
    await expect(box).toBeEnabled();
  }
  await pressKey(accounts.getByRole("checkbox", { name: toggle[0] }), "Escape");
  await pressKey(line, "Escape");
  await expect(projectsTab).toHaveCount(0);
}

const rule = (page: Page, repoId: string) =>
  page.evaluate(
    (id) =>
      window.infinitary.repos
        .list()
        .then((repos) => repos.find((repo) => repo.id === id)?.allowedAccounts),
    repoId,
  );

/** The captain asks for one task of the project; the account its saved record names. */
async function startedOn(app: LaunchedApp, repoId: string, title: string): Promise<unknown> {
  if (!app.mockProvider) throw new Error("Asking Firstmate needs the mock provider");
  const words = `${title} in website.`;
  await waitForFirstmateIdle(app.page);
  const answer = app.mockProvider.scriptFirstmateTurn(
    served({ kind: "user", origin: "captain", body: renderWake(captainTurn(words, false)) }),
    [
      {
        name: "spawn_crewmate",
        args: {
          title,
          goal: `${title}.`,
          user_words: words,
          repo_id: repoId,
          shape: { skipped_plan_because: "A one-line fix" },
        },
      },
    ],
  );
  const input = promptInput(app.page);
  await pressWindowKey(app.app, "l", ["meta"]);
  await expect(input).toBeFocused();
  await typeInto(input, words);
  await input.press("Enter");
  await expect.poll(answer.outcome, { timeout: 30_000 }).toMatchObject({ state: "closed" });
  const { tasks } = await app.page.evaluate(() => window.infinitary.tasks.board());
  const id = tasks.find((task) => task.title === title)?.id;
  if (!id) throw new Error(`No task "${title}" was started`);
  const account = () =>
    readSavedData(
      app.userDataDir,
      (db) =>
        db.prepare("SELECT account_id FROM task_execution WHERE task_id = ?").pluck().get(id) as
          | string
          | null
          | undefined,
    );
  await expect.poll(account, { timeout: 60_000 }).toBeTruthy();
  return account();
}

test("a project's accounts, picked by keys in its settings, are where its next task starts", async () => {
  test.setTimeout(240_000);
  const app = await home();
  const { page } = app;
  const { repo } = await page.evaluate(
    (path) => window.infinitary.repos.setup({ kind: "adopt", path, name: "website" }),
    website(),
  );

  await pick(app, repo.id, ["Vero"]);
  expect(await rule(page, repo.id)).toEqual([{ id: VERO, label: "Vero" }]);
  // e2e-typed-words: the captain asks for a task in the project
  expect(await startedOn(app, repo.id, "Fix the footer")).toBe(VERO);

  await pick(app, repo.id, ["Adam", "Vero"]);
  expect(await rule(page, repo.id)).toEqual([{ id: ADAM, label: "Adam" }]);
  // e2e-typed-words: the captain asks for a second task in the project
  expect(await startedOn(app, repo.id, "Fix the header")).toBe(ADAM);
});
