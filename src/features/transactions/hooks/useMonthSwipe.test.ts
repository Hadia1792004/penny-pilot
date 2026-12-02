import { renderHook } from '@testing-library/react-native';
import type { GestureResponderEvent, PanResponderGestureState } from 'react-native';

import { SWIPE_MIN_DISTANCE, SWIPE_START_DISTANCE } from '@/lib/swipe';

import { monthSwipeCallbacks, useMonthSwipe } from './useMonthSwipe';

/** Home month swipe responder (FR-DSH-08, D-100). */

const event = {} as GestureResponderEvent;
const gesture = (dx: number, dy: number) => ({ dx, dy }) as PanResponderGestureState;

describe('monthSwipeCallbacks', () => {
  it('claims a drag that starts sideways, but not taps or vertical scrolling', () => {
    const callbacks = monthSwipeCallbacks(jest.fn());
    const claims = (dx: number, dy: number) =>
      callbacks.onMoveShouldSetPanResponderCapture(event, gesture(dx, dy));

    expect(claims(SWIPE_START_DISTANCE, 0)).toBe(true);
    expect(claims(-SWIPE_START_DISTANCE, 0)).toBe(true);
    expect(claims(2, 1)).toBe(false);
    expect(claims(3, 40)).toBe(false);
  });

  it('keeps the touch until the finger lifts', () => {
    expect(monthSwipeCallbacks(jest.fn()).onPanResponderTerminationRequest()).toBe(false);
  });

  it('a swipe to the right asks for the previous month, to the left for the next', () => {
    const onSwipe = jest.fn();
    const callbacks = monthSwipeCallbacks(onSwipe);

    callbacks.onPanResponderRelease(event, gesture(SWIPE_MIN_DISTANCE, 5));
    callbacks.onPanResponderRelease(event, gesture(-SWIPE_MIN_DISTANCE, -5));

    expect(onSwipe.mock.calls).toEqual([['previous'], ['next']]);
  });

  it('does nothing for a short or vertical release', () => {
    const onSwipe = jest.fn();
    const callbacks = monthSwipeCallbacks(onSwipe);

    callbacks.onPanResponderRelease(event, gesture(SWIPE_MIN_DISTANCE - 1, 0));
    callbacks.onPanResponderRelease(event, gesture(20, 200));

    expect(onSwipe).not.toHaveBeenCalled();
  });
});

describe('useMonthSwipe', () => {
  it('returns responder handlers for a View', async () => {
    const { result } = await renderHook(() => useMonthSwipe(jest.fn()));

    expect(result.current.onMoveShouldSetResponderCapture).toEqual(expect.any(Function));
    expect(result.current.onResponderRelease).toEqual(expect.any(Function));
  });
});
