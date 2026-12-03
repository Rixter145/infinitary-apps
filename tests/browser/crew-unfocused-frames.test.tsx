import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { commands } from "vitest/browser";
import { useAnimationLoop } from "../../src/renderer/src/character/motion";

/**
 * The captain's answer on how the crew scene draws while another app has
 * focus: "Keep moving, drawn 20 times a second", returning to full speed on
 * focus, with reduced motion as it was. The display's frames are handed to the
 * loop one by one, at the times a 120 Hz screen gives them.
 */
function openLoop(slowsUnfocused: boolean) {
  const queued = new Map<number, FrameRequestCallback>();
  let handle = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    queued.set(++handle, callback);
    return handle;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => queued.delete(id));
  const focused = vi.spyOn(document, "hasFocus").mockReturnValue(true);
  let drawn = 0;
  function Loop() {
    useAnimationLoop(() => drawn++, 0, { slowsUnfocused });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  act(() => root.render(<Loop />));
  let shown = 0;
  return {
    focus: (value: boolean) => focused.mockReturnValue(value),
    /** How many frames the loop draws over one second of the screen's frames. */
    drawnInOneSecond() {
      const before = drawn;
      for (let i = 0; i < 120; i++) {
        const now = 1000 + (++shown * 1000) / 120;
        const due = [...queued.values()];
        queued.clear();
        for (const callback of due) callback(now);
      }
      return drawn - before;
    },
    close: () => act(() => root.unmount()),
  };
}

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let loop: ReturnType<typeof openLoop> | undefined;
afterEach(async () => {
  loop?.close();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await commands.emulateReducedMotion("no-preference");
});

test("with another app focused the loop draws 20 times a second, and every frame again on focus", async () => {
  await commands.emulateReducedMotion("no-preference");
  loop = openLoop(true);
  expect(loop.drawnInOneSecond()).toBe(120);
  loop.focus(false);
  // The second begins part way into a 50 ms slot already drawn while focused.
  loop.drawnInOneSecond();
  expect(loop.drawnInOneSecond()).toBe(20);
  loop.focus(true);
  expect(loop.drawnInOneSecond()).toBe(120);
});

test("a loop that does not ask to slow draws every frame with another app focused", async () => {
  await commands.emulateReducedMotion("no-preference");
  loop = openLoop(false);
  loop.focus(false);
  expect(loop.drawnInOneSecond()).toBe(120);
});

test("under reduced motion the still frame is drawn with another app focused", async () => {
  await commands.emulateReducedMotion("reduce");
  vi.spyOn(document, "hasFocus").mockReturnValue(false);
  loop = openLoop(true);
  loop.focus(false);
  expect(loop.drawnInOneSecond()).toBe(1);
});
