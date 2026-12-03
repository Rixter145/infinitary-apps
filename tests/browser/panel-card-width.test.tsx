import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { seededHome, subscribed } from "./freshHome";
import { answerSavedLooks, showCard } from "./stack";
import { openWindow } from "./window";

/**
 * A panel card's own width (docs/card-authoring.md "Card width"). The ask to
 * make a board bigger or smaller, by its approved plan: the board drags up to
 * the room between the side panels, past the widest named size, and is saved
 * apart from the width other cards open at; Enter on its edge puts it back to
 * what its panel asks for. The widths themselves are
 * `threadGeometry.test.ts`'s.
 */

const NOTE = "The meter row reads on first paint";

const one = <T extends Element>(selector: string) => document.querySelector<T>(selector);

/** The stage's card layer, whose box is the shown card. */
const width = () => one("[data-card-layer]")?.getBoundingClientRect().width ?? 0;
const expectWidth = (px: number) => expect.poll(width).toBeCloseTo(px, 0);
const edge = () => one<HTMLElement>('[data-card-edge="right"]') as HTMLElement;

test("the board's drag is its own, up to the room between the side panels", async () => {
  const bridge = fakeBridge(
    subscribed(await seededHome({ notes: [{ title: NOTE, body: "<p>All five meters.</p>" }] })),
  );
  bridge.answer("inf:cards:seen-update", { ok: true });
  bridge.answer("inf:settings:layout:set", (layout) => layout);
  bridge.answer("inf:frames:alive", { ok: true });
  const looks = answerSavedLooks(bridge);
  // Wide enough that the room between the side panels passes the full size.
  await page.viewport(1920, 1080);
  await openWindow(bridge);
  // A dock to make room between: a fresh window opens them collapsed.
  await userEvent.click(page.getByRole("button", { name: "Expand Activity", exact: true }));
  await showCard(NOTE);
  await expectWidth(560);

  const { useShellStore } = await import("../../src/renderer/src/app/store");
  useShellStore
    .getState()
    .emitPanelCard("now", { view: "board", title: "Task board", width: "wide" }, true);
  await expectWidth(800);
  // 1,920 less a 384 px dock's clearance on both sides and the stage's margin.
  const room = 1120;
  await expect.poll(() => edge().getAttribute("aria-valuemax")).toBe(String(room));

  const from = edge().getBoundingClientRect();
  await userEvent.dragAndDrop(edge(), document.body, {
    sourcePosition: { x: from.width / 2, y: from.height / 2 },
    targetPosition: { x: 1915, y: from.y + from.height / 2 },
    steps: 8,
  });
  await expectWidth(room);
  await expect.poll(() => looks.at(-1)?.panelCardWidths).toEqual({ "now/board": 1 });
  expect(looks.at(-1)?.customCardWidth).toBeUndefined();

  await showCard(NOTE);
  await expectWidth(560);
  await showCard("Task board");
  await expectWidth(room);

  edge().focus();
  await userEvent.keyboard("{Enter}");
  await expectWidth(800);
  await expect.poll(() => looks.at(-1)?.panelCardWidths).toEqual({});

  // A window whose side panels leave less than the board asks: the board
  // folds them, and its edge still ranges over the whole window.
  await page.viewport(1150, 1080);
  await expectWidth(800);
  await expect.poll(() => edge().getAttribute("aria-valuemax")).toBe("1118");
  edge().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expectWidth(832);
  await userEvent.keyboard("{End}");
  await expectWidth(1118);
  await expect.poll(() => looks.at(-1)?.panelCardWidths).toEqual({ "now/board": 1 });
  await userEvent.keyboard("{Enter}");
  await expectWidth(800);
  await expect.poll(() => looks.at(-1)?.panelCardWidths).toEqual({});
  expect([...new Set(bridge.unanswered)]).toEqual([]);
});
