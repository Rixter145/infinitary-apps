import { describe, expect, it, vi } from "vitest";
import { joined, signInToClaude } from "../../../tests/helpers/helperSignIns";

describe("Claude on a computer that runs work", () => {
  // The captain's ask for the sync with 0.8.14, keeping the fork's own changes: the fork's
  // Crew may use switch belongs to the home's Claude accounts, even where Windows account
  // folders are offered on the computer that runs work.
  it("offers no Crew may use switch for a Claude account signed in there", async () => {
    vi.stubEnv("INFINITARY_CLAUDE_FOLDERS", "1");
    const world = await joined({ claudeLogin: "live" });
    await signInToClaude(world);

    const row = await vi.waitFor(() => {
      const found = world.group()?.signIns?.accounts[0];
      if (!found) throw new Error("not yet");
      return found;
    });
    expect(row).not.toHaveProperty("crewMayUse");
  });
});
