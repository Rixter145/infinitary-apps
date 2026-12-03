import type { DeviceView } from "@shared/devices";
import { describe, expect, it } from "vitest";
import { CREW_FIT, type Layer, paintFrame, sceneBox } from "./CrewOrbit";
import { type CanvasBox, CanvasFit, paintedReach } from "./canvasBox";
import { ComputerOrbits } from "./computers";
import type { CrewColors } from "./crewmate";
import type { OrbitFrame } from "./orbit";

/**
 * The captain's ask (INF-5726): no box holds a crewmate in, so with one
 * computer a companion's circle or a task's moons may reach past the home
 * formation's 560 px square. The crew canvases may take up to the window then,
 * as they do with several computers, so such a crewmate is drawn whole, not
 * cut off at the square's edge.
 */
describe("the room for the crew canvases", () => {
  it("is the window with one computer, past the formation's square", () => {
    const viewport = { width: 1280, height: 860 };
    const box = sceneBox(undefined, viewport, CREW_FIT.extentPx);
    expect(box.width).toBeGreaterThanOrEqual(viewport.width);
    expect(box.height).toBeGreaterThanOrEqual(viewport.height - CREW_FIT.reservePx);
    // The same room several computers' scene gets when it reaches no further.
    expect(box).toEqual(sceneBox({ halfWidth: 0, halfHeight: 0 }, viewport, CREW_FIT.extentPx));
  });

  it("is never smaller than the formation's square in a small window", () => {
    const box = sceneBox(undefined, { width: 400, height: 500 }, CREW_FIT.extentPx);
    expect(box.width).toBeGreaterThanOrEqual(CREW_FIT.extentPx);
    expect(box.height).toBeGreaterThanOrEqual(CREW_FIT.extentPx);
  });
});

/** The farthest from the canvas's center that `paintFrame` draws a path point or an arc's edge, per axis. */
function paintedExtent(box: CanvasBox, frame: OrbitFrame, now: number) {
  const reached = { halfWidth: 0, halfHeight: 0 };
  const take = (x: number, y: number, r = 0) => {
    reached.halfWidth = Math.max(reached.halfWidth, Math.abs(x - box.width / 2) + r);
    reached.halfHeight = Math.max(reached.halfHeight, Math.abs(y - box.height / 2) + r);
  };
  const gradient = () => ({ addColorStop: () => {} });
  const nothing = () => {};
  const ctx = {
    moveTo: take,
    lineTo: take,
    arc: take,
    createRadialGradient: gradient,
    createLinearGradient: gradient,
    clearRect: nothing,
    beginPath: nothing,
    closePath: nothing,
    stroke: nothing,
    fill: nothing,
    save: nothing,
    restore: nothing,
    setLineDash: nothing,
  };
  const layer = { ctx } as unknown as Layer;
  const colors: CrewColors = { accent: [90, 170, 255], hot: [255, 140, 60], boost: 1 };
  paintFrame(layer, layer, box, frame, colors, now, null, null, null, null);
  return reached;
}

/**
 * The captain's ask for a cheaper crew scene: the two canvases are sized to
 * the area the crew is drawn in rather than the whole window, and the scene
 * looks the same, so nothing the painter draws may fall outside them.
 */
describe("the crew canvases", () => {
  it("fit the drawn crew, a small part of a wide window, and cut nothing off", () => {
    const window = { width: 3440, height: 1440 };
    let turn = 0;
    const model = new ComputerOrbits(0, () => ((++turn * 37) % 100) / 100);
    const studio: DeviceView = {
      id: "studio",
      kind: "work",
      name: "Studio Mac",
      pairedAt: 1,
      inReach: true,
    };
    model.configure([studio]);
    const home = ["505", "506", "507", "508", "509", "510"];
    const away = ["601", "602", "603", "604", "605"];
    for (const id of home) model.setPlacement(id, null);
    for (const id of away) model.setPlacement(id, "studio");
    for (const id of [...home, ...away]) model.spawn(id, "working", 0, true, "high");
    // A program with moons, a pinned star, a wait on the captain and an arrow.
    model.setPrograms(
      [{ id: "505", state: "live", parts: ["506", "507"].map((id) => ({ id, state: "live" })) }],
      0,
    );
    model.setPinned(["508"]);
    model.setCaptainWaits(["509"]);
    model.setReview("510", "601");

    const fit = new CanvasFit();
    let widest = 0;
    let tallest = 0;
    for (let now = 0; now <= 60_000; now += 50) {
      // Packets fly, a crewmate arrives and one goes home while it runs.
      if (now % 4000 === 0) model.signal("510", "report", now);
      if (now % 6000 === 0) model.signal("603", "steer", now);
      if (now === 20_000) {
        model.setPlacement("511", "studio");
        model.spawn("511", "working", now, false, "high");
      }
      if (now === 40_000) model.leave("602", "home", now);
      const frame = model.update(now);
      expect(frame.clustered, "two computers on the stage").toBe(true);
      const room = sceneBox(frame.scene, window, CREW_FIT.extentPx);
      const box = fit.fit(paintedReach(frame), room, CREW_FIT.extentPx, now, false);
      const drawn = paintedExtent(box, frame, now);
      expect(drawn.halfWidth, `width at ${now} ms`).toBeLessThanOrEqual(box.width / 2);
      expect(drawn.halfHeight, `height at ${now} ms`).toBeLessThanOrEqual(box.height / 2);
      widest = Math.max(widest, box.width);
      tallest = Math.max(tallest, box.height);
    }
    expect(widest * tallest).toBeLessThan((window.width * window.height) / 4);
  });
});
