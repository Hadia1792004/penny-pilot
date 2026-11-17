import {
  isHorizontalSwipeStart,
  SWIPE_DIRECTION_RATIO,
  SWIPE_MIN_DISTANCE,
  SWIPE_START_DISTANCE,
  swipeDirection,
} from './swipe';

/** Home month swipe rules (FR-DSH-08, D-100). */

describe('swipeDirection', () => {
  it('a finger moving right shows the previous month', () => {
    expect(swipeDirection(SWIPE_MIN_DISTANCE, 0)).toBe('previous');
    expect(swipeDirection(200, 10)).toBe('previous');
  });

  it('a finger moving left shows the next month', () => {
    expect(swipeDirection(-SWIPE_MIN_DISTANCE, 0)).toBe('next');
    expect(swipeDirection(-200, -10)).toBe('next');
  });

  it('ignores drags shorter than the minimum distance', () => {
    expect(swipeDirection(SWIPE_MIN_DISTANCE - 1, 0)).toBeNull();
    expect(swipeDirection(-(SWIPE_MIN_DISTANCE - 1), 0)).toBeNull();
    expect(swipeDirection(0, 0)).toBeNull();
  });

  it('accepts exactly the direction ratio and rejects anything more vertical', () => {
    const dy = 50;
    expect(swipeDirection(SWIPE_DIRECTION_RATIO * dy, dy)).toBe('previous');
    expect(swipeDirection(SWIPE_DIRECTION_RATIO * dy - 1, dy)).toBeNull();
    expect(swipeDirection(-(SWIPE_DIRECTION_RATIO * dy - 1), -dy)).toBeNull();
  });

  it('ignores vertical scrolling', () => {
    expect(swipeDirection(10, 300)).toBeNull();
    expect(swipeDirection(-80, 300)).toBeNull();
  });
});

describe('isHorizontalSwipeStart', () => {
  it('starts once the drag is clearly sideways', () => {
    expect(isHorizontalSwipeStart(SWIPE_START_DISTANCE, 0)).toBe(true);
    expect(isHorizontalSwipeStart(-SWIPE_START_DISTANCE, 2)).toBe(true);
  });

  it('does not start for taps and small movements', () => {
    expect(isHorizontalSwipeStart(SWIPE_START_DISTANCE - 1, 0)).toBe(false);
    expect(isHorizontalSwipeStart(0, 0)).toBe(false);
  });

  it('does not start for vertical or diagonal drags', () => {
    expect(isHorizontalSwipeStart(0, 40)).toBe(false);
    expect(isHorizontalSwipeStart(30, 20)).toBe(false);
  });
});
