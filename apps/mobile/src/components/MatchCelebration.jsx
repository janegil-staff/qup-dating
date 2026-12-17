// apps/mobile/src/components/MatchCelebration.jsx
// Full-screen "It's a match!": both photos, a heart that pops between them, hearts floating up, a haptic tap.
import { useEffect, useRef } from "react";
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useT } from "../lib/i18n";
import { colors, fonts, gradients } from "../lib/theme";
import { Avatar } from "./Avatar";
import { PrimaryButton } from "./ui";

const HEARTS = Array.from({ length: 12 }, (_, i) => i);

function FloatingHeart({ i, height }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration: 4000 + (i % 4) * 500, delay: (i % 6) * 350, easing: Easing.in(Easing.quad), useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [v, i]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        bottom: -30,
        left: `${(i * 37) % 95}%`,
        opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -height - 60] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "25deg"] }) }],
      }}
    >
      <Ionicons name="heart" size={14 + ((i * 7) % 20)} color="rgba(255,120,160,0.8)" />
    </Animated.View>
  );
}

export function MatchCelebration({ match, me, onClose }) {
  const t = useT();
  const { height } = useWindowDimensions();
  const pop = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const mine = match.me ?? me;

  useEffect(() => {
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Animated.parallel([
      Animated.timing(rise, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(pop, { toValue: 1, delay: 250, friction: 4, tension: 120, useNativeDriver: true }),
    ]).start();
  }, [pop, rise]);

  const message = () => {
    onClose();
    router.push(`/chat/${match.matchId}`);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        {HEARTS.map((i) => (
          <FloatingHeart key={i} i={i} height={height} />
        ))}
        <Animated.View style={[styles.content, { opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }]}>
          <Text style={styles.title}>{t("swipe.itsAMatch")}</Text>
          <Text style={styles.text}>{t("swipe.matchWith", { name: match.person.name })}</Text>

          <View style={styles.photos}>
            <Avatar person={mine ?? { name: "?" }} size={150} radius={36} style={[styles.photo, { transform: [{ rotate: "-8deg" }], marginEnd: -28 }]} />
            <Avatar person={match.person} size={150} radius={36} style={[styles.photo, { transform: [{ rotate: "8deg" }], marginStart: -28 }]} />
            <Animated.View style={[styles.heartWrap, { transform: [{ scale: pop }] }]}>
              <LinearGradient colors={gradients.rose} style={styles.heart}>
                <Ionicons name="heart" size={30} color={colors.white} />
              </LinearGradient>
            </Animated.View>
          </View>

          <PrimaryButton label={t("swipe.sendMessage")} onPress={message} style={{ alignSelf: "stretch" }} />
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={styles.keep}>{t("swipe.keepSwiping")}</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(45,10,36,0.92)", justifyContent: "center", padding: 28, overflow: "hidden" },
  content: { alignItems: "center", gap: 14 },
  title: { color: colors.white, fontFamily: fonts.bold, fontSize: 40, textAlign: "center" },
  text: { color: "rgba(255,255,255,0.8)", fontFamily: fonts.regular, fontSize: 17, textAlign: "center" },
  photos: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginVertical: 34 },
  photo: { borderWidth: 4, borderColor: colors.white },
  heartWrap: { position: "absolute", alignSelf: "center" },
  heart: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", borderWidth: 4, borderColor: colors.white },
  keep: { color: "rgba(255,255,255,0.85)", fontFamily: fonts.semibold, fontSize: 16, paddingVertical: 8 },
});
