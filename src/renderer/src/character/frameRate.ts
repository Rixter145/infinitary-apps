/** How many frames a second the crew scene and the first mate draw while another app has focus. */
export const UNFOCUSED_FPS = 20;

/**
 * The longest time one drawn frame moves a painter's model on, in seconds. It
 * lies past the gap between two unfocused frames on any display, so nothing
 * slows there, and keeps a stalled loop from leaping.
 */
export const MAX_STEP_SECONDS = 0.1;

/**
 * The unfocused frame a display frame falls in. Slots are counted from the
 * frame's own time, so two loops draw on the same display frames and the
 * window composites once for both.
 */
export function unfocusedSlot(now: number): number {
  return Math.floor((now * UNFOCUSED_FPS) / 1000);
}
