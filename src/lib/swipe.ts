/**
 * Horizontal swipe detection for the Home month switcher (FR-DSH-08, D-100). Pure functions on
 * the finger's movement in dp, so the gesture rules are unit-tested apart from React Native.
 */

/** Movement after which a mostly horizontal drag is treated as a swipe, not a tap. */
export const SWIPE_START_DISTANCE = 12;

/** Distance a released swipe must have covered to change the month. */
export const SWIPE_MIN_DISTANCE = 60;

/** A swipe must move at least this many times further sideways than up or down. */
export const SWIPE_DIRECTION_RATIO = 2;

/** Which month a swipe moves to: a finger moving right shows the previous month. */
export type SwipeDirection = 'previous' | 'next';

function isMostlyHorizontal(dx: number, dy: number): boolean {
  return Math.abs(dx) >= SWIPE_DIRECTION_RATIO * Math.abs(dy);
}

/** True once a drag has clearly started sideways — the swipe then takes over the touch. */
export function isHorizontalSwipeStart(dx: number, dy: number): boolean {
  return Math.abs(dx) >= SWIPE_START_DISTANCE && isMostlyHorizontal(dx, dy);
}

/** The month a released drag asks for, or `null` when it was too short or not sideways enough. */
export function swipeDirection(dx: number, dy: number): SwipeDirection | null {
  if (Math.abs(dx) < SWIPE_MIN_DISTANCE || !isMostlyHorizontal(dx, dy)) return null;
  return dx > 0 ? 'previous' : 'next';
}
