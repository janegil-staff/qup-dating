// apps/mobile/src/app/chat/[id].jsx
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, FlatList, I18nManager, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { dayLabel, timeAgo } from "@qup-dating/shared/realtime";
import { useI18n } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { useRealtime, useRealtimeContext } from "../../lib/realtime";
import { clock } from "../../lib/time";
import { colors, fonts, gradients } from "../../lib/theme";
import { Avatar } from "../../components/Avatar";
import { useColors, useStyles } from "../../lib/themeMode";

const TYPING_IDLE_MS = 3000;

/** New bubbles slide up softly. */
function SlideIn({ children, style }) {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{children}</Animated.View>;
}

function TypingDots() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const dots = [useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current];
  useEffect(() => {
    const anims = dots.map((d, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(d, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(d, { toValue: 0, duration: 300, useNativeDriver: true }),
          Animated.delay(450 - i * 150),
        ])
      )
    );
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={[styles.bubble, styles.theirs, { flexDirection: "row", gap: 5, paddingVertical: 15 }]}>
      {dots.map((d, i) => (
        <Animated.View key={i} style={[styles.typingDot, { opacity: d.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), transform: [{ translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }] }]} />
      ))}
    </View>
  );
}

export default function Chat() {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const { t, locale } = useI18n();
  const { api } = useAuth();
  const realtime = useRealtimeContext();
  const { id } = useLocalSearchParams();
  const [person, setPerson] = useState(null);
  const [messages, setMessages] = useState([]);
  const [otherReadAt, setOtherReadAt] = useState(null);
  const [otherTyping, setOtherTyping] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const list = useRef(null);
  const typingTimer = useRef(null);
  const typingSent = useRef(false);
  const theirTypingTimer = useRef(null);
  const seenIds = useRef(new Set()); // only animate bubbles that arrive after opening the chat

  const add = (items) => setMessages((prev) => [...prev, ...items.filter((m) => !prev.some((p) => p.id === m.id))]);
  const markRead = useCallback(() => AppState.currentState === "active" && realtime?.emit("read", { matchId: id }), [id, realtime]);

  const load = useCallback(async () => {
    try {
      const r = await api.messages(id);
      r.messages.forEach((m) => seenIds.current.add(m.id));
      setPerson(r.person);
      setOtherReadAt(r.otherReadAt);
      setMessages(r.messages);
      markRead();
    } catch {
      router.back();
    }
  }, [api, id, markRead]);

  useEffect(() => {
    load();
  }, [load, realtime?.connected]);

  useRealtime("message:new", ({ matchId, message }) => {
    if (matchId !== id) return;
    add([message]);
    if (!message.mine) {
      setOtherTyping(false);
      markRead();
    }
  });
  useRealtime("typing", ({ matchId, typing }) => {
    if (matchId !== id) return;
    setOtherTyping(typing);
    clearTimeout(theirTypingTimer.current);
    if (typing) theirTypingTimer.current = setTimeout(() => setOtherTyping(false), TYPING_IDLE_MS * 2);
  });
  useRealtime("read", ({ matchId, at }) => matchId === id && setOtherReadAt(at));
  useRealtime("presence", ({ userId, online, lastActiveAt }) => setPerson((p) => (p && p.id === userId ? { ...p, online, lastActiveAt } : p)));

  const setTyping = (typing) => {
    if (typingSent.current === typing) return;
    typingSent.current = typing;
    realtime?.emit("typing", { matchId: id, typing });
  };
  const onType = (value) => {
    setText(value);
    setTyping(value.trim().length > 0);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), TYPING_IDLE_MS);
  };

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setError("");
    setText("");
    setTyping(false);
    try {
      const { message } = await api.sendMessage(id, body);
      add([message]);
    } catch (err) {
      setText(body);
      setError(t(errorKey(err)));
    }
  };

  const block = async () => {
    setMenu(false);
    await api.block(person.id).catch(() => {});
    router.back();
  };

  const lastMine = [...messages].reverse().find((m) => m.mine);
  const seen = lastMine && otherReadAt && new Date(otherReadAt) >= new Date(lastMine.createdAt);
  const status = otherTyping ? t("chat.typing") : person?.online ? t("chat.online") : person?.lastActiveAt ? t("chat.lastActive", { time: timeAgo(person.lastActiveAt, locale) }) : "";

  const renderItem = ({ item: m, index }) => {
    const prev = messages[index - 1];
    const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
    const grouped = prev && !newDay && prev.mine === m.mine;
    const Wrap = seenIds.current.has(m.id) ? View : SlideIn;
    seenIds.current.add(m.id);
    return (
      <View>
        {newDay && <Text style={styles.day}>{dayLabel(m.createdAt, locale)}</Text>}
        <Wrap style={{ marginTop: grouped ? 3 : 10, alignItems: m.mine ? "flex-end" : "flex-start" }}>
          {m.mine ? (
            <LinearGradient colors={gradients.rose} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.bubble, styles.mine]}>
              <Text style={[styles.bubbleText, { color: colors.white }]}>{m.text}</Text>
            </LinearGradient>
          ) : (
            <View style={[styles.bubble, styles.theirs]}>
              <Text style={styles.bubbleText}>{m.text}</Text>
            </View>
          )}
          {!grouped || index === messages.length - 1 ? <Text style={styles.time}>{clock(m.createdAt, locale)}</Text> : null}
        </Wrap>
        {m === lastMine && seen && (
          <View style={styles.seen}>
            {person && <Avatar person={person} size={16} />}
            <Text style={styles.seenText}>{t("chat.seen")}</Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name={I18nManager.isRTL ? "arrow-forward" : "arrow-back"} size={26} color={c.ink} />
        </Pressable>
        {person && (
          <View>
            <Avatar person={person} size={42} />
            {person.online && <View style={styles.onlineDot} />}
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.headerName} numberOfLines={1}>
            {person?.name ?? ""}
          </Text>
          {!!status && <Text style={[styles.status, (otherTyping || person?.online) && { color: otherTyping ? colors.rose : "#059669" }]}>{status}</Text>}
        </View>
        <Pressable onPress={() => setMenu(!menu)} hitSlop={12} disabled={!person}>
          <Ionicons name="ellipsis-horizontal" size={24} color={c.ink} />
        </Pressable>
      </View>
      {menu && (
        <Pressable onPress={block} style={styles.menu}>
          <Ionicons name="ban-outline" size={20} color={colors.danger} />
          <Text style={styles.menuText}>{t("safety.block")}</Text>
        </Pressable>
      )}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={10}>
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 8, flexGrow: 1 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          renderItem={renderItem}
          ListEmptyComponent={
            person && (
              <View style={styles.hello}>
                <Avatar person={person} size={110} />
                <Text style={styles.helloText}>{t("chat.sayHi", { name: person.name })}</Text>
              </View>
            )
          }
          ListFooterComponent={
            otherTyping ? (
              <SlideIn style={{ marginTop: 10, alignItems: "flex-start" }}>
                <TypingDots />
              </SlideIn>
            ) : null
          }
        />
        {!!error && <Text style={styles.error}>{error}</Text>}
        <View style={styles.composer}>
          <TextInput
            value={text}
            onChangeText={onType}
            placeholder={t("chat.placeholder")}
            placeholderTextColor={c.muted}
            maxLength={2000}
            multiline
            style={styles.input}
          />
          <Pressable onPress={send} disabled={!text.trim()} accessibilityLabel={t("chat.send")} style={!text.trim() && { opacity: 0.4 }}>
            <LinearGradient colors={gradients.rose} style={styles.send}>
              <Ionicons name="send" size={20} color={colors.white} style={I18nManager.isRTL && { transform: [{ scaleX: -1 }] }} />
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.canvas },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: c.surface, borderBottomWidth: 1, borderColor: c.line },
  onlineDot: { position: "absolute", bottom: 0, end: 0, width: 13, height: 13, borderRadius: 7, backgroundColor: "#10b981", borderWidth: 2, borderColor: colors.white },
  headerName: { fontFamily: fonts.semibold, fontSize: 17, color: c.ink },
  status: { fontFamily: fonts.regular, fontSize: 12, color: c.muted },
  menu: { position: "absolute", top: 100, end: 16, zIndex: 10, flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: c.surface, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, elevation: 6, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 12 },
  menuText: { fontFamily: fonts.medium, fontSize: 16, color: colors.danger },
  day: { textAlign: "center", fontFamily: fonts.medium, fontSize: 12, color: c.muted, marginTop: 14, marginBottom: 4 },
  bubble: { maxWidth: "80%", borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10 },
  mine: { borderBottomEndRadius: 6 },
  theirs: { backgroundColor: c.surface, borderBottomStartRadius: 6, borderWidth: 1, borderColor: c.line },
  bubbleText: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: c.ink },
  time: { fontFamily: fonts.regular, fontSize: 11, color: c.muted, marginTop: 3, marginHorizontal: 6 },
  typingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.rose },
  seen: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 5, marginTop: 4 },
  seenText: { fontFamily: fonts.regular, fontSize: 11, color: c.muted },
  hello: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, paddingVertical: 40 },
  helloText: { fontFamily: fonts.medium, fontSize: 17, color: c.muted, textAlign: "center" },
  error: { color: colors.danger, paddingHorizontal: 16, fontFamily: fonts.medium },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: c.surface, borderTopWidth: 1, borderColor: c.line },
  input: { flex: 1, maxHeight: 120, backgroundColor: c.tint, borderRadius: 24, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12, fontSize: 16, fontFamily: fonts.regular, color: c.ink, textAlign: I18nManager.isRTL ? "right" : "left" },
  send: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
});
