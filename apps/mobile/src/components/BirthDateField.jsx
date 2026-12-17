// apps/mobile/src/components/BirthDateField.jsx
// Date of birth: a field like the others that opens a sheet with three wheels (day, month, year) in the
// reader's language and order. Only allowed dates can be picked (18–100 years). Plain JavaScript, so it looks
// the same on iPhone, Android and the web, and needs no new build. value/onChange use "YYYY-MM-DD".
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, I18nManager, Modal, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { clampBirthDate, dateOrder, formatBirthDate, fromIso, monthNames, startDate, toIso, wheelOptions } from "@qup-dating/shared/dates";
import { useI18n } from "../lib/i18n";
import { colors, fonts } from "../lib/theme";
import { useColors, useStyles } from "../lib/themeMode";
import { PrimaryButton } from "./ui";

const ITEM = 44; // height of one row
const VISIBLE = 5; // rows shown; the middle one is the choice

export function BirthDateField({ value, onChange, placeholder }) {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const shown = formatBirthDate(value, locale);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={shown ? `${placeholder}: ${shown}` : placeholder}
        style={({ pressed }) => [styles.field, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name="calendar-outline" size={20} color={c.muted} />
        <Text style={[styles.fieldText, !shown && { color: c.muted }]} numberOfLines={1}>
          {shown || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={c.muted} />
      </Pressable>
      {open && (
        <DateSheet
          title={placeholder}
          value={value}
          onClose={() => setOpen(false)}
          onDone={(iso) => {
            onChange(iso);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

function DateSheet({ title, value, onClose, onDone }) {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const { t, locale } = useI18n();
  const [sel, setSel] = useState(() => (fromIso(value) ? clampBirthDate(fromIso(value)) : startDate()));
  const { years, months, days } = wheelOptions(sel.y, sel.m);
  const names = useMemo(() => monthNames(locale), [locale]);
  const order = useMemo(() => dateOrder(locale), [locale]);
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(slide, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [slide]);

  const close = (then) =>
    Animated.timing(slide, { toValue: 0, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(then);

  const set = (key) => (v) => setSel((s) => clampBirthDate({ ...s, [key]: v }));
  const wheels = {
    d: <Wheel key="d" label={t("date.day")} items={days} value={sel.d} onChange={set("d")} flex={0.8} />,
    m: <Wheel key="m" label={t("date.month")} items={months} value={sel.m} onChange={set("m")} format={(m) => names[m - 1]} flex={1.7} />,
    y: <Wheel key="y" label={t("date.year")} items={years} value={sel.y} onChange={set("y")} flex={1.1} />,
  };
  const iso = toIso(sel.y, sel.m, sel.d);

  return (
    <Modal transparent visible animationType="none" onRequestClose={() => close(onClose)} statusBarTranslucent>
      <Animated.View style={[styles.backdrop, { opacity: slide }]}>
        <Pressable style={{ flex: 1 }} onPress={() => close(onClose)} accessibilityLabel={t("account.cancel")} />
      </Animated.View>
      <Animated.View
        style={[styles.sheet, { transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) }] }]}
      >
        <SafeAreaView edges={["bottom"]}>
          <View style={styles.handle} />
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.preview} accessibilityLiveRegion="polite">
            {formatBirthDate(iso, locale)}
          </Text>
          <View style={styles.wheels}>
            <View pointerEvents="none" style={styles.band} />
            {order.map((k) => wheels[k])}
          </View>
          <PrimaryButton label={t("date.done")} arrow={false} onPress={() => close(() => onDone(iso))} style={{ marginTop: 18 }} />
        </SafeAreaView>
      </Animated.View>
    </Modal>
  );
}

/** One scrolling column. Snaps to rows; rows fade and shrink away from the middle like a wheel. */
function Wheel({ items, value, onChange, format = String, label, flex }) {
  const styles = useStyles(makeStyles);
  const index = Math.max(0, items.indexOf(value));
  const scrollY = useRef(new Animated.Value(index * ITEM)).current;
  const list = useRef(null);
  const offset = useRef(index * ITEM);
  const settle = useRef(null);
  const placed = useRef(false);

  // The value changed from outside (another wheel made this day invalid): move there
  useEffect(() => {
    if (Math.abs(offset.current - index * ITEM) > 1) list.current?.scrollTo({ y: index * ITEM, animated: true });
  }, [index, items.length]);

  const pick = (i) => {
    const next = Math.min(Math.max(i, 0), items.length - 1);
    if (items[next] !== value) onChange(items[next]);
    return next;
  };

  // When scrolling stops (also on the web, where there is no momentum event), take the middle row
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
    useNativeDriver: false,
    listener: (e) => {
      offset.current = e.nativeEvent.contentOffset.y;
      clearTimeout(settle.current);
      settle.current = setTimeout(() => {
        const i = pick(Math.round(offset.current / ITEM));
        if (Math.abs(offset.current - i * ITEM) > 1) list.current?.scrollTo({ y: i * ITEM, animated: true });
      }, 120);
    },
  });
  useEffect(() => () => clearTimeout(settle.current), []);

  return (
    <View
      style={{ flex, height: ITEM * VISIBLE }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: format(value) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => {
        const i = pick(index + (e.nativeEvent.actionName === "increment" ? 1 : -1));
        list.current?.scrollTo({ y: i * ITEM, animated: true });
      }}
    >
      <Animated.ScrollView
        ref={list}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        contentOffset={{ x: 0, y: index * ITEM }}
        onContentSizeChange={() => {
          // contentOffset isn't used on the web (and not always on Android): go to the value once there are rows
          if (!placed.current) {
            placed.current = true;
            list.current?.scrollTo({ y: index * ITEM, animated: false });
          }
        }}
        contentContainerStyle={{ paddingVertical: ITEM * ((VISIBLE - 1) / 2) }}
        scrollEventThrottle={16}
        onScroll={onScroll}
        importantForAccessibility="no-hide-descendants"
      >
        {items.map((item, i) => {
          const range = [(i - 2) * ITEM, i * ITEM, (i + 2) * ITEM];
          const opacity = scrollY.interpolate({ inputRange: range, outputRange: [0.25, 1, 0.25], extrapolate: "clamp" });
          const scale = scrollY.interpolate({ inputRange: range, outputRange: [0.84, 1, 0.84], extrapolate: "clamp" });
          return (
            <Pressable key={item} onPress={() => list.current?.scrollTo({ y: i * ITEM, animated: true })} style={styles.row}>
              <Animated.Text style={[styles.rowText, { opacity, transform: [{ scale }] }]} numberOfLines={1}>
                {format(item)}
              </Animated.Text>
            </Pressable>
          );
        })}
      </Animated.ScrollView>
    </View>
  );
}

const makeStyles = (c) => ({
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  fieldText: { flex: 1, fontSize: 16, fontFamily: fonts.regular, color: c.ink, textAlign: I18nManager.isRTL ? "right" : "left" },
  backdrop: { ...absolute, backgroundColor: "rgba(10,2,8,0.6)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: c.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 16,
  },
  handle: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: c.line, marginBottom: 14 },
  title: { fontFamily: fonts.medium, fontSize: 14, color: c.muted, textAlign: "center" },
  preview: { fontFamily: fonts.bold, fontSize: 24, color: c.ink, textAlign: "center", marginTop: 2, marginBottom: 12 },
  wheels: { flexDirection: "row", gap: 6 },
  band: {
    position: "absolute",
    left: 0,
    right: 0,
    top: ITEM * ((VISIBLE - 1) / 2),
    height: ITEM,
    borderRadius: 14,
    backgroundColor: c.dark ? c.surface2 : c.tint,
    borderWidth: 1,
    borderColor: c.dark ? "rgba(236,28,92,0.35)" : colors.petal,
  },
  row: { height: ITEM, alignItems: "center", justifyContent: "center" },
  rowText: { fontFamily: fonts.semibold, fontSize: 19, color: c.ink },
});
const absolute = { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 };
