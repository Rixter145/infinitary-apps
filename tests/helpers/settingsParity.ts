import type { ActionName } from "@shared/actions";
import type { DeviceView } from "@shared/devices";
import { type Core, startCore } from "../../src/core/index";
import { createAppTools } from "../../src/core/pi/appTools";
import { catalogRefreshesSettled } from "../../src/core/pi/modelRuntime";
import { fakeHost, quotaFixture } from "./bootedCore";
import { scratchDir } from "./scratchDirs";

export async function startParityCore(prefix: string): Promise<Core> {
  const userDataDir = scratchDir(prefix);
  process.env.PI_OFFLINE = "1";
  quotaFixture(`${prefix}quota-`, []);
  const core = await startCore({
    ...fakeHost(userDataDir).host,
    browser: {
      open: async () => {
        throw new Error("Settings must not open a task browser.");
      },
    },
  });
  return core;
}

export async function stopParityCore(core: Core): Promise<void> {
  await core?.dispose();
  await core?.services.workspace.poolSettled();
  await core?.services.workspace.deletionsSettled();
  await catalogRefreshesSettled();
  delete process.env.INFINITARY_QUOTA_FIXTURE_DIR;
}

export function appTool(core: Core, name: "app_change" | "app_state") {
  const found = createAppTools({
    dispatch: core.dispatch,
    actor: () => ({ kind: "firstmate", wake: "captain" }),
  }).find((each) => each.name === name);
  if (!found) throw new Error(`Missing ${name}`);
  return found;
}

export function operationsOf(core: Core) {
  return core.services.tasks.list().filter((task) => task.kind === "operation");
}

/** Runs one action as the captain asked it; answers its reply and the Activity lines it left. */
export async function askedOf(
  core: Core,
  action: ActionName,
  value: Record<string, unknown>,
  evidence = "Please.",
) {
  const before = new Set(operationsOf(core).map((task) => task.id));
  const answer = await appTool(core, "app_change").run({ action, value, evidence });
  let reply: { action?: string; answer?: Record<string, unknown>; current?: unknown } = {};
  try {
    reply = JSON.parse(answer.text);
  } catch {
    throw new Error(`${action} was refused: ${answer.text}`);
  }
  return {
    reply,
    lines: operationsOf(core)
      .filter((task) => !before.has(task.id))
      .map((task) => task.title),
  };
}

export const device = (extra: Partial<DeviceView> = {}): DeviceView =>
  ({ id: "mini", kind: "mac", name: "Mac mini", inReach: true, ...extra }) as DeviceView;
