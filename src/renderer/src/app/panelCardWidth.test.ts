import { afterEach, expect, it, vi } from "vitest";
import type { Appearance } from "../../../shared/preferences";
import { panelCardEntryId } from "./stack";
import { useShellStore } from "./store";
import { card, DECIDE, resetShell } from "./storeTestKit";

const shell = () => useShellStore.getState();
afterEach(() => {
  vi.unstubAllGlobals();
  resetShell();
});

// The ask to make a board bigger or smaller, by its approved plan: a drag
// saves a width for that panel's view alone, and the edge's double click or
// Enter takes it away again.
it("keeps a panel card's dragged width apart from the size other cards open at", () => {
  useShellStore.setState({
    cardsSeeded: true,
    customCardWidth: { share: 0.75, on: true },
    panelCardWidths: { "notes/reader": 0.5 },
  });
  shell().applyCards([card({ id: "decision", status: "ready", actions: DECIDE })]);
  shell().dragCard("decision", { share: 0.6, whole: false, saves: 0.6 });
  const board = (id: string) =>
    panelCardEntryId(
      "now",
      shell().emitPanelCard("now", { id, view: "board", title: "Task board" }, true),
    );
  const first = board("board");
  const second = board("project");
  shell().dragCard(second, { share: 0.9, whole: false, saves: 0.9 });
  shell().dragCard(first, { share: 1, whole: false, saves: 1 });
  shell().keepCardDrag(first);
  expect(shell().panelCardWidths).toEqual({ "notes/reader": 0.5, "now/board": 1 });
  expect(shell().customCardWidth).toEqual({ share: 0.75, on: true });
  // The other board card shows the saved width; the dragged one stays put, and
  // the card that is no board keeps its own drag.
  expect(Object.keys(shell().cardDrags).sort()).toEqual(["decision", first].sort());

  shell().dragCard(second, { share: 0.9, whole: false, saves: 0.9 });
  shell().resetCardWidth(first);
  expect(shell().panelCardWidths).toEqual({ "notes/reader": 0.5 });
  expect(shell().customCardWidth).toEqual({ share: 0.75, on: true });
  expect(Object.keys(shell().cardDrags)).toEqual(["decision"]);
});

// A save made before the saved look has loaded holds no widths yet, and sent
// as an empty record it would remove the ones this computer saved.
it("leaves saved panel widths out of a save made before the look has loaded", async () => {
  const sent: Partial<Appearance>[] = [];
  vi.stubGlobal("document", { documentElement: { style: { setProperty: () => undefined } } });
  vi.stubGlobal("window", {
    infinitary: {
      settings: {
        setAppearance: async (look: Appearance) => {
          sent.push(look);
          return look;
        },
      },
    },
  });
  shell().saveCustomCardWidth({ share: 0.5, on: true });
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).not.toHaveProperty("panelCardWidths");
});
