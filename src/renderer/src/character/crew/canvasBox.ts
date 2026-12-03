import { CREW_REACH_PX, crewmateReach } from "./crewmate";
import type { OrbitFrame } from "./orbit";

/** A crew canvas's size, CSS px, centered on the Firstmate. */
export type CanvasBox = { width: number; height: number };

/**
 * The step a canvas side moves in, CSS px, so drifting crew rarely reallocate
 * it, and how long it keeps room nobody has needed, so an orbit that swings
 * out and back does not reallocate it on every turn.
 */
export const CANVAS_FIT = { stepPx: 64, shrinkAfterMs: 4000 } as const;

type Reach = { halfWidth: number; halfHeight: number };

/** How far from the Firstmate's center anything painted from `frame` lies, CSS px. */
export function paintedReach(frame: OrbitFrame): Reach {
  let halfWidth = 0;
  let halfHeight = 0;
  const take = (at: { x: number; y: number }, reach: number) => {
    halfWidth = Math.max(halfWidth, Math.abs(at.x) + reach);
    halfHeight = Math.max(halfHeight, Math.abs(at.y) + reach);
  };
  // Arrows and star joins run between two crewmates, so these cover them too.
  for (const cm of frame.crew) {
    const reach = crewmateReach(cm.size);
    take(cm, reach);
    for (const ghost of cm.trail) take(ghost, reach);
    for (const point of cm.streak ?? []) take(point, reach);
  }
  for (const packet of frame.packets) take(packet, CREW_REACH_PX.packet);
  for (const program of frame.programs) {
    take(program, CREW_REACH_PX.programMark);
    for (const ring of program.rings) for (const point of ring) take(point, CREW_REACH_PX.line);
  }
  return { halfWidth, halfHeight };
}

type Side = { held: number; peak: number; since: number };

/**
 * One side's size: it grows at once, and shrinks to the most it needed once
 * `shrinkAfterMs` has passed without needing what it holds.
 */
function fitSide(side: Side, need: number, now: number): number {
  if (need >= side.held) {
    side.held = need;
    side.peak = 0;
    side.since = now;
    return need;
  }
  side.peak = Math.max(side.peak, need);
  if (now - side.since >= CANVAS_FIT.shrinkAfterMs) {
    side.held = side.peak;
    side.peak = 0;
    side.since = now;
  }
  return side.held;
}

/**
 * Sizes the crew canvases to the area the crew is drawn in, which is what the
 * window composites on every frame: never under the formation's square, never
 * past `room`, the most the scene may paint on.
 */
export class CanvasFit {
  private width: Side = { held: 0, peak: 0, since: 0 };
  private height: Side = { held: 0, peak: 0, since: 0 };

  fit(
    /** From `paintedReach`; null takes the whole room, for a sky that fills it. */
    reach: Reach | null,
    room: CanvasBox,
    extent: number,
    /** Real time, ms. */
    now: number,
    /** A still frame has no later one to shrink on. */
    still: boolean,
  ): CanvasBox {
    const need = (half: number, most: number) =>
      Math.min(
        most,
        Math.max(extent, Math.ceil((2 * half) / CANVAS_FIT.stepPx) * CANVAS_FIT.stepPx),
      );
    if (still) {
      this.width.held = 0;
      this.height.held = 0;
    }
    const width = reach ? need(reach.halfWidth, room.width) : room.width;
    const height = reach ? need(reach.halfHeight, room.height) : room.height;
    return {
      width: Math.min(room.width, fitSide(this.width, width, now)),
      height: Math.min(room.height, fitSide(this.height, height, now)),
    };
  }
}
