import { describe, expect, it, vi } from "vitest";
import { joined } from "../../../tests/helpers/helperSignIns";

describe("Claude on a computer that runs work", () => {
  // The approved plan adds accounts in this computer's own Settings only: the
  // home offers no folder to pick, so a row there must not invite another.
  it("keeps the one login, even where that computer could hold several", async () => {
    vi.stubEnv("INFINITARY_CLAUDE_FOLDERS", "1");
    const world = await joined({ claudeLogin: "live" });
    const { signInId } = await world.signIns.start(world.deviceId, "anthropic-claude", "oauth");
    expect(await world.ended(signInId)).toMatchObject({ outcome: "signed-in" });

    const row = await vi.waitFor(() => {
      const found = world.group()?.signIns?.accounts[0];
      if (!found) throw new Error("not yet");
      return found;
    });
    // A row carrying the switch is how Settings knows another account may be added.
    expect(row).not.toHaveProperty("crewMayUse");
  });
});
