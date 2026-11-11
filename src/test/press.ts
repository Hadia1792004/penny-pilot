/**
 * Minimal touch event for Pressable's responder handlers (what a real finger press sends), so
 * tests can observe the pressed state between `responderGrant` and `responderRelease`.
 */
export function touchEvent() {
  return {
    persist: () => {},
    currentTarget: { measure: () => {} },
    nativeEvent: { touches: [], changedTouches: [], pageX: 0, pageY: 0, timestamp: Date.now() },
  };
}
