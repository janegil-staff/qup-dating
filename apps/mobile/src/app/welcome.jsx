// apps/mobile/src/app/welcome.jsx
// Two swipeable intro pages: the photo welcome, then what Qup Dating is about (follows the theme, dark by default).
import { useRef, useState } from "react";
import { FlatList, I18nManager, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useT } from "../lib/i18n";
import { colors, fonts, gradients, shadow } from "../lib/theme";
import { Dots, Logo, PrimaryButton, Underline } from "../components/ui";
import { LanguagePicker } from "../components/LanguagePicker";
import { useColors, useStyles } from "../lib/themeMode";

const hero = require("../../assets/landing/hero.jpg");
const photos = [require("../../assets/landing/profile-2.jpg"), require("../../assets/landing/profile-1.jpg"), require("../../assets/landing/profile-3.jpg")];

const signUp = () => router.push({ pathname: "/sign-in", params: { mode: "signUp" } });
const signIn = () => router.push("/sign-in");

export default function Welcome() {
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const list = useRef(null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.plum }}>
      <StatusBar style={page === 0 || c.dark ? "light" : "dark"} />
      <FlatList
        ref={list}
        data={[0, 1]}
        keyExtractor={String}
        style={{ flex: 1 }}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setPage(Math.round(Math.abs(e.nativeEvent.contentOffset.x) / width))}
        renderItem={({ item }) => <View style={{ width, height }}>{item === 0 ? <PhotoPage /> : <AboutPage />}</View>}
      />
    </View>
  );
}

function PhotoPage() {
  const styles = useStyles(makeStyles);
  const t = useT();
  return (
    <View style={{ flex: 1 }}>
      <Image source={hero} resizeMode="cover" style={styles.heroImage} />
      <LinearGradient colors={gradients.photoFade} locations={[0.3, 0.6, 1]} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={["rgba(45,10,36,0.55)", "rgba(45,10,36,0)"]} style={styles.topShade} />
      <SafeAreaView style={styles.photoPage}>
        <View style={styles.topRow}>
          <Logo size={26} light />
          <LanguagePicker light compact />
        </View>

        <View style={styles.photoBottom}>
          <Text style={styles.heroTitle}>{t("landing.slogan")}</Text>
          <Text style={styles.heroText}>{t("landing.subtitle")}</Text>
          <PrimaryButton label={t("auth.signUp")} onPress={signUp} style={{ alignSelf: "stretch" }} />
          <Pressable onPress={signIn} hitSlop={8}>
            <Text style={styles.heroLink}>{t("auth.haveAccount")}</Text>
          </Pressable>
          <Dots count={2} active={0} light />
        </View>
      </SafeAreaView>
    </View>
  );
}

// What sets Qup Dating apart: 35 languages, video calls and profiles verified with a selfie
function AboutPage() {
  const styles = useStyles(makeStyles);
  const t = useT();
  const { height } = useWindowDimensions();
  const roomForPhotos = height >= 780; // small phones, and the iPhone-sized window on an iPad, need the space for the text
  const features = [
    { icon: "globe-outline", title: t("landing.languageTitle"), text: t("landing.languageText") },
    { icon: "videocam-outline", title: t("call.title"), text: t("call.locked") },
    { icon: "shield-checkmark-outline", title: t("verify.title"), text: t("verify.intro") },
  ];

  return (
    <SafeAreaView style={styles.aboutPage}>
      <Logo size={22} style={{ alignSelf: "center" }} />
      <Text style={styles.aboutTitle}>{t("landing.aboutTitle")}</Text>
      <Underline style={{ alignSelf: "center" }} />

      <View style={styles.features}>
        {features.map((f) => (
          <View key={f.icon} style={styles.feature}>
            <View style={styles.featureIcon}>
              <Ionicons name={f.icon} size={24} color={colors.rose} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.featureTitle}>{f.title}</Text>
              <Text style={styles.featureText}>{f.text}</Text>
            </View>
          </View>
        ))}
      </View>

      {roomForPhotos && (
        <View style={styles.fan}>
          <Image source={photos[0]} style={[styles.fanSide, { transform: [{ rotate: "-9deg" }], left: "8%" }]} />
          <Image source={photos[2]} style={[styles.fanSide, { transform: [{ rotate: "9deg" }], right: "8%" }]} />
          <View>
            <Image source={photos[1]} style={styles.fanCenter} />
            <View style={styles.fanHeart}>
              <Ionicons name="heart" size={22} color={colors.white} />
            </View>
          </View>
          <Ionicons name="heart-outline" size={26} color={colors.rose} style={{ position: "absolute", top: -6, left: "6%", transform: [{ rotate: "-15deg" }] }} />
          <Ionicons name="heart-outline" size={30} color={colors.rose} style={{ position: "absolute", top: -12, right: "6%", transform: [{ rotate: "15deg" }] }} />
        </View>
      )}

      <View style={{ gap: 14, marginTop: "auto" }}>
        <Dots count={2} active={1} />
        <PrimaryButton label={t("auth.signUp")} onPress={signUp} />
        <Pressable onPress={signIn} hitSlop={8}>
          <Text style={styles.aboutLink}>{t("auth.haveAccount")}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (c) => ({
  heroImage: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  topShade: { position: "absolute", top: 0, left: 0, right: 0, height: 180 },
  photoPage: { flex: 1, paddingHorizontal: 24, paddingBottom: 12 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 8 },
  photoBottom: { marginTop: "auto", gap: 16, alignItems: "center" },
  heroTitle: { color: colors.white, fontFamily: fonts.bold, fontSize: 36, lineHeight: 42, textAlign: "center", letterSpacing: -0.5 },
  heroText: { color: "rgba(255,255,255,0.88)", fontFamily: fonts.regular, fontSize: 17, lineHeight: 24, textAlign: "center", marginBottom: 6 },
  heroLink: { color: colors.white, fontFamily: fonts.medium, fontSize: 15, textAlign: "center", textDecorationLine: "underline" },

  aboutPage: { flex: 1, backgroundColor: c.canvas, paddingHorizontal: 24, paddingBottom: 12, paddingTop: 8 },
  aboutTitle: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 36, color: c.ink, textAlign: "center", marginTop: 18, marginBottom: 8 },
  features: { gap: 18, marginTop: 26 },
  feature: { flexDirection: "row", alignItems: "center", gap: 14 },
  featureIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: c.dark ? c.tint : colors.petal, alignItems: "center", justifyContent: "center" },
  featureTitle: { fontFamily: fonts.semibold, fontSize: 17, color: c.ink, textAlign: I18nManager.isRTL ? "right" : "left" },
  featureText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19, color: c.muted, marginTop: 2, textAlign: I18nManager.isRTL ? "right" : "left" },
  fan: { height: 210, marginTop: 30, alignItems: "center", justifyContent: "center" },
  fanSide: { position: "absolute", top: 30, width: "30%", aspectRatio: 3 / 4, borderRadius: 18, borderWidth: 4, borderColor: c.dark ? c.surface2 : colors.white, ...shadow },
  fanCenter: { width: 130, aspectRatio: 3 / 4, borderRadius: 20, borderWidth: 4, borderColor: c.dark ? c.surface2 : colors.white, ...shadow },
  fanHeart: {
    position: "absolute",
    bottom: -18,
    alignSelf: "center",
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.rose,
    borderWidth: 3,
    borderColor: c.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
  aboutLink: { color: colors.rose, fontFamily: fonts.medium, fontSize: 15, textAlign: "center" },
});
