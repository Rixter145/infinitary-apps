import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import { describe, expect, it } from "vitest";
import { accountDir, bridge, fakeClient, fakeStore } from "../../../tests/helpers/claudeAuthFakes";
import { ClaudeAuthBackend } from "./claudeAuth";

// SCR-46 part 1: an account that carries its own folder signs in, reads and signs out there.
describe("ClaudeAuthBackend on an account's own folder", () => {
  it("runs the client in the account's folder and reads that folder, not the default login's", async () => {
    const client = fakeClient({ identity: { email: "work@example.test", plan: "max" } });
    const bindings: unknown[] = [];
    const defaultStore = accountDir("default");
    const own = accountDir("own");
    const backend = new ClaudeAuthBackend({
      run: (args, dir, options) => {
        bindings.push(options?.binding);
        return client.run(args, dir, options);
      },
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
    expect(bindings).toContainEqual({ via: "config-dir", configDir: own });
    expect(backend.binding(ref)).toEqual({ via: "config-dir", configDir: own });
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

  it("hands the default login's run no binding", async () => {
    const client = fakeClient();
    const bindings: unknown[] = [];
    const store = accountDir("store");
    const backend = new ClaudeAuthBackend({
      run: (args, dir, options) => {
        bindings.push(options?.binding);
        return client.run(args, dir, options);
      },
      available: () => true,
      readStore: fakeStore,
      configDir: () => store,
    });
    await backend.status({ providerId: CLAUDE_PROVIDER_ID, accountId: "a", dir: accountDir("v") });
    expect(bindings.every((binding) => binding === undefined)).toBe(true);
    expect(backend.binding({ providerId: CLAUDE_PROVIDER_ID, accountId: "a", dir: store })).toEqual(
      {
        via: "default-login",
      },
    );
  });
});
