import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import { describe, expect, it } from "vitest";
import { accountDir, bridge, fakeClient, fakeStore } from "../../../tests/helpers/claudeAuthClient";
import { ClaudeAuthBackend } from "./claudeAuth";

// SCR-46 part 1: an account that carries its own folder signs in, reads and signs out there.
describe("ClaudeAuthBackend on an account's own folder", () => {
  it("runs the client in the account's folder and reads that folder, not the default login's", async () => {
    const client = fakeClient({ identity: { email: "work@example.test", plan: "max" } });
    const defaultStore = accountDir("default");
    const own = accountDir("own");
    const backend = new ClaudeAuthBackend({
      run: client.run,
      available: () => true,
      readStore: fakeStore,
      configDir: () => defaultStore,
    });
    const ref = {
      providerId: CLAUDE_PROVIDER_ID,
      accountId: "acct_own",
      dir: accountDir("vault"),
      configDir: own,
    };

    await backend.login({ ...ref, type: "oauth", bridge: bridge() });

    expect(client.calls.every((call) => call.configDir === own)).toBe(true);
    expect(backend.binding(ref)).toEqual({ via: "own-folder", configDir: own, ownSettings: true });
    expect(await backend.status(ref)).toMatchObject({ connected: true });
    // The default login's folder, never signed in here, stays signed out.
    expect(
      await backend.status({
        providerId: CLAUDE_PROVIDER_ID,
        accountId: "acct_x",
        dir: accountDir("v2"),
      }),
    ).toMatchObject({ connected: false });
  });

  it("binds an account with no folder to the default login and reads its store", async () => {
    const client = fakeClient();
    const store = accountDir("store");
    writeFileSync(join(store, "credential"), "a-terminal-login");
    const backend = new ClaudeAuthBackend({
      run: client.run,
      available: () => true,
      readStore: fakeStore,
      configDir: () => store,
    });
    const ref = { providerId: CLAUDE_PROVIDER_ID, accountId: "a", dir: accountDir("v") };
    expect(await backend.status(ref)).toMatchObject({ connected: true });
    expect(backend.binding(ref)).toEqual({ via: "default-login" });
  });
});
