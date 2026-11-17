import { useMemo } from 'react';
import {
  PanResponder,
  type GestureResponderHandlers,
  type PanResponderCallbacks,
} from 'react-native';

import { isHorizontalSwipeStart, swipeDirection, type SwipeDirection } from '@/lib/swipe';

/**
 * The responder callbacks of the Home month swipe (FR-DSH-08, D-100). A drag that clearly starts
 * sideways claims the touch (capture phase), so a transaction row under the finger is not pressed
 * and the list does not scroll; taps and vertical scrolling are never claimed. On release a long
 * enough swipe calls `onSwipe`.
 */
export function monthSwipeCallbacks(onSwipe: (direction: SwipeDirection) => void) {
  return {
    onMoveShouldSetPanResponderCapture: (_event, gesture) =>
      isHorizontalSwipeStart(gesture.dx, gesture.dy),
    // Once the swipe has the touch, keep it until the finger lifts.
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: (_event, gesture) => {
      const direction = swipeDirection(gesture.dx, gesture.dy);
      if (direction) onSwipe(direction);
    },
  } satisfies PanResponderCallbacks;
}

/** Touch handlers for the area of Home that changes month when swiped. */
export function useMonthSwipe(
  onSwipe: (direction: SwipeDirection) => void,
): GestureResponderHandlers {
  return useMemo(() => PanResponder.create(monthSwipeCallbacks(onSwipe)).panHandlers, [onSwipe]);
}
