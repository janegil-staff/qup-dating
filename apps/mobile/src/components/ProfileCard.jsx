// apps/mobile/src/components/ProfileCard.jsx
// The Discover card: photos you tap through, the essentials over the photo, and an info button that opens
// the full profile (ProfileDetails) in a sheet. Same design as the website.
import { activeRecently, presenceKey } from "@qup-dating/shared/realtime";
import { useEffect, useState } from "react";
import { Animated, I18nManager, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { GOALS, INTERESTS } from "@qup-dating/shared/profile-options";
import { LANGUAGES } from "@qup-dating/shared/languages";
import { useT } from "../lib/i18n";
import { colors, fonts, gradients } from "../lib/theme";
import { VerifiedBadge } from "./VerifiedBadge";
import { useColors, useStyles } from "../lib/themeMode";

const languageName = (code) => LANGUAGES.find((l) => l.code === code)?.name ?? code;

const STAMPS = { like: "swipe.like", pass: "swipe.pass", superlike: "swipe.superLike" };

/** stamp: "like" | "pass" | "superlike"; stampOpacity can be an Animated value that follows the drag. */
export function ProfileCard({ person, onInfo, onMore, stamp, stampOpacity = 1 }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const photos = person.photos?.length ? person.photos : [null];
  useEffect(() => {
    setIndex(0);
  }, [person.id]);
  const step = (dir) => setIndex((i) => Math.min(photos.length - 1, Math.max(0, i + dir)));
  // In right-to-left languages the left side moves forward
  const back = I18nManager.isRTL ? 1 : -1;

  return (
    <View style={styles.card}>
      <Photo src={photos[index]} name={person.name} />
      {photos.length > 1 && (
        <>
          <View style={styles.tapRow}>
            <Pressable style={{ flex: 1 }} onPress={() => step(back)} />
            <Pressable style={{ flex: 2 }} onPress={() => step(-back)} />
          </View>
          <View style={styles.bars} pointerEvents="none">
            {photos.map((_, i) => (
              <View key={i} style={[styles.bar, i === index && styles.barOn]} />
            ))}
          </View>
        </>
      )}
      {person.superLikedMe && (
        <View style={styles.superBadge} pointerEvents="none">
          <Ionicons name="star" size={14} color={colors.white} />
          <Text style={styles.superBadgeText}>{t("swipe.superLikedYou", { name: person.name })}</Text>
        </View>
      )}
      {onMore && (
        <Pressable onPress={onMore} hitSlop={10} style={styles.more} accessibilityLabel={`${t("safety.report")} / ${t("safety.block")}`}>
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.white} />
        </Pressable>
      )}

      <LinearGradient colors={gradients.cardInfo} locations={[0, 0.45, 1]} style={styles.info} pointerEvents="box-none">
        <View style={styles.infoRow} pointerEvents="box-none">
          <View style={{ flex: 1, gap: 8 }} pointerEvents="none">
            <Text style={styles.nameLine} numberOfLines={1}>
              <Text style={styles.name}>{person.name} </Text>
              <Text style={styles.age}>{person.age} </Text>
              <VerifiedBadge person={person} size={26} />
            </Text>
            <View style={styles.chips}>
              {activeRecently(person) && <Glass dot text={t(presenceKey(person))} />}
              {person.goal && <Glass text={`${GOALS[person.goal]} ${t(`goal.${person.goal}`)}`} />}
              {person.distanceKm != null && <Glass icon="location-outline" text={t("profile.distanceAway", { km: person.distanceKm })} />}
            </View>
            {person.interests?.length > 0 && (
              <View style={styles.chips}>
                {person.interests.slice(0, 3).map((key) => (
                  <Glass key={key} subtle text={`${INTERESTS[key]} ${t(`interest.${key}`)}`} />
                ))}
                {person.interests.length > 3 && <Glass subtle text={`+${person.interests.length - 3}`} />}
              </View>
            )}
          </View>
          {onInfo && (
            <Pressable onPress={onInfo} style={styles.infoButton} accessibilityLabel={t("swipe.viewProfile")} hitSlop={8}>
              <Ionicons name="chevron-up" size={24} color={colors.white} />
            </Pressable>
          )}
        </View>
      </LinearGradient>

      {stamp && <Stamp kind={stamp} opacity={stampOpacity} />}
    </View>
  );
}

/** LIKE / NOPE / SUPER LIKE over the photo. opacity can be an Animated value that follows a drag. */
export function Stamp({ kind, opacity = 1 }) {
  const t = useT();
  return (
    <Animated.View style={[styles.stamp, stampStyles[kind], { opacity }]} pointerEvents="none">
      <Text style={[styles.stampText, { color: stampColors[kind] }]}>{t(STAMPS[kind])}</Text>
    </Animated.View>
  );
}

function Photo({ src, name }) {
  if (!src)
    return (
      <LinearGradient colors={[colors.rose, colors.plum]} style={[StyleSheet.absoluteFill, styles.center]}>
        <Text style={styles.initial}>{name?.[0]?.toUpperCase()}</Text>
      </LinearGradient>
    );
  return <Image source={{ uri: src }} style={StyleSheet.absoluteFill} resizeMode="cover" />;
}

function Glass({ text, icon, subtle, dot }) {
  return (
    <View style={[styles.glass, subtle && styles.glassSubtle]}>
      {dot && <View style={styles.activeDot} />}
      {icon && <Ionicons name={icon} size={13} color={colors.white} />}
      <Text style={styles.glassText}>{text}</Text>
    </View>
  );
}

/** The whole profile, Hinge-style: prompts as big quotes with more photos between them. */
export function ProfileDetails({ person, footer, header, onClose, onLikeItem }) {
  const t = useT();
  const c = useColors();
  const d = useStyles(makeDetailStyles);
  const extra = (person.photos ?? []).slice(1);
  const prompts = person.prompts ?? [];
  const blocks = [];
  for (let i = 0; i < Math.max(prompts.length, extra.length); i++) {
    if (prompts[i]) blocks.push({ type: "prompt", ...prompts[i] });
    if (extra[i]) blocks.push({ type: "photo", src: extra[i], index: i + 1 });
  }
  const heart = (about, quote) =>
    onLikeItem && (
      <Pressable onPress={() => onLikeItem({ about, quote })} style={[styles.itemHeart, d.itemHeart]} accessibilityLabel={t("swipe.likeThis")} hitSlop={6}>
        <Ionicons name="heart" size={22} color={colors.rose} />
      </Pressable>
    );
  const basics = [
    person.heightCm && { icon: "resize-outline", text: `${person.heightCm} cm` },
    person.job && { icon: "briefcase-outline", text: person.job },
    person.languages?.length && { icon: "chatbubble-outline", text: person.languages.map(languageName).join(", ") },
    person.emailConfirmed && { icon: "mail-open-outline", text: t("profile.emailConfirmed") },
  ].filter(Boolean);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.surface }} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.detailPhoto}>
        <Photo src={person.photos?.[0]} name={person.name} />
        {onClose && (
          <Pressable onPress={onClose} style={styles.closeButton} accessibilityLabel={t("swipe.close")} hitSlop={8}>
            <Ionicons name="chevron-down" size={26} color={colors.white} />
          </Pressable>
        )}
      </View>
      <View style={styles.details}>
        {header}
        <View>
          <Text style={styles.nameLine}>
            <Text style={[styles.name, { color: c.ink, fontSize: 30 }]}>{person.name} </Text>
            <Text style={[styles.age, { color: c.muted, fontSize: 24 }]}>{person.age} </Text>
            <VerifiedBadge person={person} size={24} />
          </Text>
          {person.distanceKm != null && <Text style={[styles.distance, d.distance]}>{t("profile.distanceAway", { km: person.distanceKm })}</Text>}
          {!!presenceKey(person) && (
            <View style={styles.presenceRow}>
              <View style={[styles.activeDot, !activeRecently(person) && { backgroundColor: c.muted }]} />
              <Text style={[styles.distance, d.distance, { marginTop: 0 }]}>{t(presenceKey(person))}</Text>
            </View>
          )}
        </View>

        {person.goal && (
          <Section label={t("profile.goal")}>
            <Text style={[styles.goal, d.goal]}>
              {GOALS[person.goal]} {t(`goal.${person.goal}`)}
            </Text>
          </Section>
        )}
        {!!person.bio && (
          <Section label={t("profile.bio")}>
            <Text style={[styles.body, d.body]}>{person.bio}</Text>
          </Section>
        )}
        {basics.length > 0 && (
          <Section label={t("profile.basics")}>
            <View style={styles.chips}>
              {basics.map((b) => (
                <View key={b.text} style={[styles.pill, d.pill]}>
                  <Ionicons name={b.icon} size={15} color={colors.rose} />
                  <Text style={[styles.pillText, d.pillText]}>{b.text}</Text>
                </View>
              ))}
            </View>
          </Section>
        )}
        {blocks.map((b, i) =>
          b.type === "prompt" ? (
            <View key={`p${i}`} style={[styles.prompt, d.prompt, onLikeItem && { paddingBottom: 64 }]}>
              <Text style={styles.promptQ}>{t(`prompt.${b.key}`)}</Text>
              <Text style={[styles.promptA, d.promptA]}>{b.answer}</Text>
              {heart({ prompt: b.key }, { prompt: b.key, answer: b.answer })}
            </View>
          ) : (
            <View key={`f${i}`}>
              <Image source={{ uri: b.src }} style={styles.extraPhoto} />
              {heart({ photo: b.index }, { photo: b.src })}
            </View>
          )
        )}
        {person.interests?.length > 0 && (
          <Section label={t("profile.interests")}>
            <View style={styles.chips}>
              {person.interests.map((key) => (
                <View key={key} style={[styles.pill, d.pill, styles.pillOutline, d.pillOutline]}>
                  <Text style={[styles.pillText, d.pillText]}>
                    {INTERESTS[key]} {t(`interest.${key}`)}
                  </Text>
                </View>
              ))}
            </View>
          </Section>
        )}
        {footer}
      </View>
    </ScrollView>
  );
}

function Section({ label, children }) {
  const d = useStyles(makeDetailStyles);
  return (
    <View style={[styles.section, d.section]}>
      <Text style={[styles.sectionLabel, d.sectionLabel]}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 28, overflow: "hidden", backgroundColor: colors.plum },
  center: { alignItems: "center", justifyContent: "center" },
  initial: { fontSize: 96, color: "rgba(255,255,255,0.9)", fontFamily: fonts.bold },
  tapRow: { ...StyleSheet.absoluteFillObject, flexDirection: "row" },
  bars: { position: "absolute", top: 10, left: 12, right: 12, flexDirection: "row", gap: 5 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.35)" },
  barOn: { backgroundColor: colors.white },
  more: { position: "absolute", top: 24, end: 14, backgroundColor: "rgba(0,0,0,0.3)", borderRadius: 999, padding: 6 },
  info: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 110, paddingHorizontal: 18, paddingBottom: 18 },
  infoRow: { flexDirection: "row", alignItems: "flex-end", gap: 12 },
  nameLine: { textAlign: I18nManager.isRTL ? "right" : "left" },
  name: { color: colors.white, fontFamily: fonts.bold, fontSize: 34 },
  age: { color: colors.white, fontFamily: fonts.regular, fontSize: 28 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  activeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#34d399" },
  presenceRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  glass: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(255,255,255,0.25)", borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  glassSubtle: { backgroundColor: "rgba(255,255,255,0.15)" },
  glassText: { color: colors.white, fontFamily: fonts.medium, fontSize: 13.5 },
  infoButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.2)", borderWidth: 1, borderColor: "rgba(255,255,255,0.4)", alignItems: "center", justifyContent: "center" },
  stamp: { position: "absolute", top: 54, borderWidth: 5, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 2 },
  stampLike: { start: 22, borderColor: colors.like, transform: [{ rotate: "-12deg" }] },
  stampPass: { end: 22, borderColor: colors.rose, transform: [{ rotate: "12deg" }] },
  stampSuper: { alignSelf: "center", top: undefined, bottom: 170, borderColor: colors.superLike, transform: [{ rotate: "-6deg" }] },
  superBadge: { position: "absolute", top: 24, start: 14, flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: colors.superLike, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6, maxWidth: "75%" },
  superBadgeText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 13 },
  stampText: { fontFamily: fonts.bold, fontSize: 36, letterSpacing: 2, textTransform: "uppercase" },
  detailPhoto: { width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.plum },
  // Fully inside the photo: a button hanging past its parent only gets taps on the part inside it
  closeButton: { position: "absolute", bottom: 16, end: 16, width: 52, height: 52, borderRadius: 26, backgroundColor: colors.rose, alignItems: "center", justifyContent: "center", zIndex: 2, borderWidth: 2, borderColor: "rgba(255,255,255,0.85)", shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  details: { padding: 18, paddingTop: 22, gap: 14 },
  distance: { color: colors.muted, fontFamily: fonts.regular, fontSize: 15, marginTop: 2, textAlign: I18nManager.isRTL ? "right" : "left" },
  section: { borderRadius: 22, borderWidth: 1, borderColor: colors.petal, padding: 16, gap: 8 },
  sectionLabel: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.muted, textAlign: I18nManager.isRTL ? "right" : "left" },
  goal: { fontFamily: fonts.semibold, fontSize: 19, color: colors.plum, textAlign: I18nManager.isRTL ? "right" : "left" },
  body: { fontFamily: fonts.regular, fontSize: 16.5, lineHeight: 24, color: colors.plum, textAlign: I18nManager.isRTL ? "right" : "left" },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.blush, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  pillOutline: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.petal },
  pillText: { fontFamily: fonts.regular, fontSize: 15, color: colors.plum },
  prompt: { backgroundColor: colors.blush, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 22, gap: 8 },
  promptQ: { fontFamily: fonts.semibold, fontSize: 14, color: colors.rose, textAlign: I18nManager.isRTL ? "right" : "left" },
  promptA: { fontFamily: fonts.semibold, fontSize: 23, lineHeight: 30, color: colors.plum, textAlign: I18nManager.isRTL ? "right" : "left" },
  itemHeart: { position: "absolute", bottom: 12, end: 12, width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  extraPhoto: { width: "100%", aspectRatio: 4 / 5, borderRadius: 22 },
});

const stampStyles = { like: styles.stampLike, pass: styles.stampPass, superlike: styles.stampSuper };
const stampColors = { like: colors.like, pass: colors.rose, superlike: colors.superLike };

// The parts of the full profile that follow the light/dark theme
const makeDetailStyles = (c) => ({
  distance: { color: c.muted },
  section: { borderColor: c.line },
  sectionLabel: { color: c.muted },
  goal: { color: c.ink },
  body: { color: c.ink },
  pill: { backgroundColor: c.tint },
  pillOutline: { backgroundColor: c.surface, borderColor: c.line },
  pillText: { color: c.ink },
  prompt: { backgroundColor: c.tint },
  promptA: { color: c.ink },
  itemHeart: { backgroundColor: c.surface },
});
