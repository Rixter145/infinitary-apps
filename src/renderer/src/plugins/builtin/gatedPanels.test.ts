import type { ThisMac } from "@shared/devices";
import { READ_NAMES } from "@shared/reads";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import batches from "../../../../../resources/runbooks/batches/runbook.json";
import { useShellStore } from "../../app/store";
import { PluginHost } from "../host";
import { registerBuiltinPlugin, startGatedPanels } from "./index";

const HOME: ThisMac = { role: "home", left: null };

const VIEW: Extract<ThisMac, { role: "view" }> = {
  role: "view",
  name: "Studio",
  address: "studio.local",
  joinedAt: 1_000,
  contact: "lost",
  readOnly: null,
  heardAt: 1_500,
  caughtUp: 0,
};

/** Whether the first mate answers the window; until it does, every ask is refused. */
let inReach = false;

function answer<T>(value: T) {
  return vi.fn(async () => {
    if (!inReach) throw new Error("out of reach");
    return value;
  });
}

/** The store reads these again on the same signals; no panel gate waits on them. */
const refused = async () => {
  throw new Error("out of reach");
};

function windowApi() {
  return {
    releaseNotes: { list: refused },
    devices: { shown: refused },
    secrets: { shown: refused },
    cards: { list: refused },
    tasks: { board: refused },
    app: { firstRun: refused },
    voice: { callShown: refused },
    conversation: { lastTurn: refused },
    knowledge: { enabled: answer({ enabled: true, held: true }) },
    settings: {
      getRunbooks: answer([{ id: batches.id, source: "builtin" as const, enabled: true }]),
    },
    events: { on: () => () => {} },
    plugins: { read: answer(null) },
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

let stop = () => {};

beforeEach(() => {
  inReach = false;
});

afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

describe("the gated panels of a window refused at start", () => {
  // INO-77: a home window asked the Knowledge and Batches gates once while its
  // link was down, and neither panel came to its rail after the link returned.
  it.each<[string, ThisMac, ThisMac]>([
    ["its own link comes back", HOME, { ...HOME, linkBack: 1 }],
    ["it catches up with its own first mate", HOME, { ...HOME, caughtUp: 1 }],
    ["a view's first mate comes back in reach", VIEW, { ...VIEW, contact: "in-reach" }],
  ])("registers Knowledge and Batches once %s", async (_signal, before, after) => {
    const api = windowApi();
    vi.stubGlobal("window", { infinitary: api });
    useShellStore.setState({ thisMac: before });
    const host = new PluginHost({ reads: new Set(READ_NAMES) });
    registerBuiltinPlugin(host);
    stop = startGatedPanels(host);
    await settle();
    expect(host.sidePanels.get("knowledge")).toBeUndefined();
    expect(host.sidePanels.get("batches-panel")).toBeUndefined();

    inReach = true;
    useShellStore.getState().applyThisMac(after);
    await settle();

    expect(host.sidePanels.get("knowledge")?.title).toBe("Knowledge");
    expect(host.sidePanels.get("batches-panel")?.title).toBe("Batches");
  });
});
