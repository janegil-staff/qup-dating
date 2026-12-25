// apps/mobile/src/components/KeyboardView.jsx
// Keeps text fields above the keyboard. Android draws the app edge to edge, so usually the app has to make room
// itself, but sometimes the view has already been made shorter. So only the part that the keyboard really covers is
// added, never the keyboard's whole height. Put it in a view that starts at the top of the screen.
// `iosOffset` is extra space above the keyboard on iPhone.
import { useEffect, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Text, View } from "react-native";

/** How much of a view the keyboard covers: from the keyboard's top edge (screenY) to the view's bottom edge. */
export function keyboardOverlap(frame, keyboard) {
  if (!frame || !keyboard) return 0;
  return Math.max(0, frame.y + frame.height - keyboard.screenY);
}

function AndroidKeyboardView({ style, children }) {
  const [frame, setFrame] = useState(null);
  const [keyboard, setKeyboard] = useState(() => Keyboard.metrics() ?? null);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => setKeyboard(e.endCoordinates));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboard(null));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const padding = keyboardOverlap(frame, keyboard);

  return (
    <View onLayout={(e) => setFrame(e.nativeEvent.layout)} style={[{ flex: 1 }, style, { paddingBottom: padding }]}>
      {children}
      {/* Test label, only in development: never in the store version */}
      {__DEV__ && keyboard && (
        <Text pointerEvents="none" style={{ position: "absolute", top: 4, alignSelf: "center", zIndex: 99, backgroundColor: "#0a7", color: "#fff", fontSize: 11, paddingHorizontal: 6 }}>
          {`KB3 y${Math.round(keyboard.screenY)} h${Math.round(keyboard.height)} b${Math.round((frame?.y ?? 0) + (frame?.height ?? 0))} pad ${Math.round(padding)}`}
        </Text>
      )}
    </View>
  );
}

export function KeyboardView({ style, iosOffset = 0, children }) {
  if (Platform.OS === "android") return <AndroidKeyboardView style={style}>{children}</AndroidKeyboardView>;
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={iosOffset} style={[{ flex: 1 }, style]}>
      {children}
    </KeyboardAvoidingView>
  );
}
