import { afterEach, expect, it } from "vitest";
import { panelCardEntryId } from "./stack";
import { useShellStore } from "./store";
import { card, DECIDE, resetShell } from "./storeTestKit";

const shell = () => useShellStore.getState();
afterEach(resetShell);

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
  // Both board cards show the saved width; the other card keeps its own drag.
  expect(Object.keys(shell().cardDrags)).toEqual(["decision"]);

  shell().dragCard(second, { share: 0.9, whole: false, saves: 0.9 });
  shell().resetCardWidth(first);
  expect(shell().panelCardWidths).toEqual({ "notes/reader": 0.5 });
  expect(shell().customCardWidth).toEqual({ share: 0.75, on: true });
  expect(Object.keys(shell().cardDrags)).toEqual(["decision"]);
});
