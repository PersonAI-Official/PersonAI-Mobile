import { useEffect, useState } from "react";
import {
  Keyboard,
  Platform,
  type KeyboardEvent,
  type KeyboardMetrics,
} from "react-native";
import {
  useSafeAreaFrame,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

function computeKeyboardOverlap(
  coordinates: KeyboardMetrics,
  windowHeight: number,
  bottomInset: number,
): number {
  const { height, screenY } = coordinates;
  if (height <= 0) {
    return 0;
  }
  if (screenY > 0) {
    // On iOS and edge-to-edge Android (API 35+ / edgeToEdgeEnabled), `adjustResize`
    // keeps `windowHeight` full-screen while `screenY` tracks the keyboard top.
    // On older Android where the OS resizes the window, `windowHeight <= screenY`,
    // yielding 0 here and preventing double padding.
    return Math.max(0, windowHeight - screenY - bottomInset);
  }
  // While iOS prepares the keyboard (cross-fade), `screenY` is 0; fall back to
  // `height`. iOS `height` includes `bottomInset`, whereas Android `height` in
  // `ReactRootView` already subtracts system bar insets.
  return Platform.OS === "ios"
    ? Math.max(0, height - bottomInset)
    : Math.max(0, height);
}

/**
 * Height covered by a docked software keyboard, excluding the bottom safe-area
 * inset that `Screen` already reserves.
 *
 * `KeyboardAvoidingView` does not reliably apply its padding on iOS 26 and
 * leaves the composer underneath the keyboard, and edge-to-edge Android (`API 35+`)
 * disables OS window resizing for `adjustResize`. Listening to the keyboard
 * notifications directly keeps the padding in sync across both platforms.
 */
export function useKeyboardOverlap(): number {
  const insets = useSafeAreaInsets();
  const frame = useSafeAreaFrame();
  const [overlap, setOverlap] = useState(0);

  useEffect(() => {
    if (Platform.OS !== "ios" && Platform.OS !== "android") {
      setOverlap(0);
      return;
    }

    const applyCoordinates = (coordinates?: KeyboardMetrics | null) => {
      if (!coordinates) {
        setOverlap(0);
        return;
      }
      setOverlap(computeKeyboardOverlap(coordinates, frame.height, insets.bottom));
    };

    const current = Keyboard.metrics?.();
    if (current) {
      applyCoordinates(current);
    }

    const onShow = (event: KeyboardEvent) =>
      applyCoordinates(event.endCoordinates);
    const onHide = () => setOverlap(0);

    if (Platform.OS === "ios") {
      const show = Keyboard.addListener("keyboardWillShow", onShow);
      const change = Keyboard.addListener("keyboardWillChangeFrame", onShow);
      const hide = Keyboard.addListener("keyboardWillHide", onHide);

      return () => {
        show.remove();
        change.remove();
        hide.remove();
      };
    }

    const show = Keyboard.addListener("keyboardDidShow", onShow);
    const hide = Keyboard.addListener("keyboardDidHide", onHide);

    return () => {
      show.remove();
      hide.remove();
    };
  }, [frame.height, insets.bottom]);

  return overlap;
}