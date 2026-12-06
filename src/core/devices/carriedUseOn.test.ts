import { PROTOCOL_VERSION } from "@shared/ipc";
import { describe, expect, it, vi } from "vitest";
import { openInMemoryDatabase } from "../storage/db";
import { SettingsStore } from "../storage/settingsStore";
import { CarriedUseOn } from "./carriedUseOn";
import { DeviceSignIns } from "./deviceSignIns";

/**
 * Project picks this fork saved, for accounts another computer holds. The
 * ask: saved project picks become Use on lists.
 */

const MINI = { id: "mini", kind: "work" as const, name: "Mac mini", pairedAt: 1 };

const row = (id: string, useOn?: string[]) => ({
  id,
  providerId: "openai-codex",
  kind: "subscription_oauth",
  label: id,
  enabled: true,
  connected: true,
  pinned: false,
  createdAt: 1,
  ...(useOn ? { useOn } : {}),
});

describe("carried project picks for another computer's accounts", () => {
  it("limits them at home until that computer takes Use on, then saves it there", async () => {
    const settings = new SettingsStore(openInMemoryDatabase());
    // "job" picked one account, "home" another, and nothing picked acct_none for either.
    settings.setCarriedPicks({
      projects: [
        { id: "job", repos: ["r-job"] },
        { id: "home", repos: ["r-home"] },
      ],
      picks: { "r-job": ["acct_work"], "r-home": ["acct_own"] },
      computers: {},
    });
    const saved = new Map<string, string[]>();
    const changes: string[] = [];
    const sent: unknown[] = [];
    const signIns = new DeviceSignIns({
      devices: () => [MINI],
      work: {
        ask: async (_deviceId: string, channel: string, args: unknown[]) => {
          if (channel === "inf:sign-ins:use-on") {
            const [{ accountId, projects }] = args as [{ accountId: string; projects: string[] }];
            sent.push([accountId, projects]);
            saved.set(accountId, projects);
            return { ok: true };
          }
          return {
            providers: [],
            accounts: ["acct_work", "acct_own", "acct_none"].map((id) => row(id, saved.get(id))),
            quota: null,
          };
        },
        onWorkDevice: () => () => {},
        inReach: () => true,
        version: () => ({ contract: PROTOCOL_VERSION, takesWork: true, changes: [...changes] }),
      },
      emit: () => {},
      broadcastEvent: () => {},
      carried: new CarriedUseOn(settings),
    });
    const read = () =>
      Object.fromEntries(
        (signIns.view()[0]?.signIns?.accounts ?? []).map((account) => [account.id, account.useOn]),
      );
    const limited = { acct_work: ["job"], acct_own: ["home"], acct_none: [] };
    try {
      await signIns.refresh(MINI.id);
      expect(read()).toEqual(limited);
      expect(sent).toEqual([]);

      changes.push("account-use-on");
      await signIns.refresh(MINI.id);

      // An empty list cannot be saved there, so it stays held here.
      await vi.waitFor(() =>
        expect(settings.getCarriedPicks()?.computers[MINI.id]).toEqual({ acct_none: [] }),
      );
      expect(sent).toEqual([
        ["acct_work", ["job"]],
        ["acct_own", ["home"]],
      ]);
      expect(read()).toEqual(limited);
    } finally {
      signIns.dispose();
    }
  });
});
