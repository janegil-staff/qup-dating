// apps/mobile/src/app/chat/[id].jsx
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, AppState, Easing, FlatList, I18nManager, Image, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardView } from "../../components/KeyboardView";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { dayLabel, erasedMessage as erased, presenceKey } from "@qup-dating/shared/realtime";
import { useI18n } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { useRealtime, useRealtimeContext } from "../../lib/realtime";
import { clock } from "../../lib/time";
import { colors, fonts, gradients } from "../../lib/theme";
import { Avatar } from "../../components/Avatar";
import { useColors, useStyles } from "../../lib/themeMode";
import { pickPhoto, withDetail } from "../../lib/pickPhoto";
import { sendChatPhoto } from "@qup-dating/shared/api";
import { ChatMessage } from "../../components/ChatMessage";
import { VerifiedBadge } from "../../components/VerifiedBadge";
import { ProfileDetails } from "../../components/ProfileCard";
import { useCall } from "../../components/call/CallProvider";
import { ReportSheet } from "../../components/safety/ReportSheet";
import { ScamWarning } from "../../components/safety/ScamWarning";
import { scamWarnings, shareTip } from "@qup-dating/shared/safety";
import { GifPicker } from "../../components/GifPicker";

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
  const [picking, setPicking] = useState(null); // message id with the reaction bar open
  const [gifsEnabled, setGifsEnabled] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [calls, setCalls] = useState(null); // { available, allowed, unlocked } for video calls
  const [callHint, setCallHint] = useState("");
  const [reporting, setReporting] = useState(null); // { reason, note } while the report sheet is open
  const [viewing, setViewing] = useState(false); // their full profile, opened from the header
  const call = useCall();
  const list = useRef(null);
  const typingTimer = useRef(null);
  const typingSent = useRef(false);
  const theirTypingTimer = useRef(null);
  const scrolledOnce = useRef(false);
  const listHeight = useRef(0);
  const seenIds = useRef(new Set()); // only animate bubbles that arrive after opening the chat

  const add = (items) => setMessages((prev) => [...prev, ...items.filter((m) => !prev.some((p) => p.id === m.id))]);
  const markRead = useCallback(() => AppState.currentState === "active" && realtime?.emit("read", { matchId: id }), [id, realtime]);

  const load = useCallback(async () => {
    try {
      const r = await api.messages(id);
      r.messages.forEach((m) => seenIds.current.add(m.id));
      setPerson(r.person);
      setOtherReadAt(r.otherReadAt);
      setCalls(r.calls ?? null);
      setMessages(r.messages);
      markRead();
      // Rows are measured one by one, so scroll again once they have all been laid out
      for (const ms of [80, 300]) setTimeout(() => list.current?.scrollToEnd({ animated: false }), ms);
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
  useRealtime("match:ended", ({ matchId }) => matchId === id && leave()); // they unmatched
  useRealtime("message:reaction", ({ matchId, messageId, reactions }) => {
    if (matchId === id) setMessages((items) => items.map((m) => (m.id === messageId ? { ...m, reactions } : m)));
  });
  useRealtime("message:deleted", ({ matchId, messageId }) => {
    if (matchId === id) setMessages((items) => items.map((m) => (m.id === messageId ? erased(m) : m)));
  });

  useEffect(() => {
    api
      .gifsEnabled()
      .then(setGifsEnabled)
      .catch(() => {});
  }, [api]);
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

  const sendGif = async (gif) => {
    setGifOpen(false);
    setError("");
    try {
      const { message } = await api.sendGif(id, { id: gif.id, ...gif.gif });
      add([message]);
    } catch (err) {
      setError(t(errorKey(err)));
    }
  };

  const sendPhoto = async () => {
    setError("");
    let file;
    try {
      file = await pickPhoto();
    } catch (err) {
      setError(withDetail(t("errors.photoUpload"), { detail: `picker: ${err?.message ?? err}` }));
      return;
    }
    if (!file) return;
    setUploading(true);
    try {
      const { message } = await sendChatPhoto(api, id, file);
      add([message]);
    } catch (err) {
      setError(withDetail(t(errorKey(err)), err));
    } finally {
      setUploading(false);
    }
  };

  const react = async (m, emoji) => {
    setPicking(null);
    const others = (m.reactions ?? []).filter((r) => !r.mine);
    setMessages((items) => items.map((x) => (x.id === m.id ? { ...x, reactions: emoji ? [...others, { emoji, mine: true }] : others } : x)));
    try {
      const { reactions } = await api.react(id, m.id, emoji);
      setMessages((items) => items.map((x) => (x.id === m.id ? { ...x, reactions } : x)));
    } catch {}
  };

  // Deleted for both: shown at once, put back if the server says no
  const remove = async (m) => {
    setPicking(null);
    setMessages((items) => items.map((x) => (x.id === m.id ? erased(x) : x)));
    try {
      await api.deleteMessage(id, m.id);
    } catch {
      setMessages((items) => items.map((x) => (x.id === m.id ? m : x)));
    }
  };

  const block = async () => {
    setMenu(false);
    await api.block(person.id).catch(() => {});
    router.back();
  };

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/messages"));

  // Unmatch: ends the match for both without blocking, after asking once
  const [confirmUnmatch, setConfirmUnmatch] = useState(false);
  const unmatch = async () => {
    setConfirmUnmatch(false);
    await api.unmatch(id).catch(() => {});
    leave();
  };

  // Calls unlock once you've both written; checked here too, so the button works right after their first reply
  const written = (mine) => messages.some((m) => m.mine === mine && m.kind !== "call");
  const unlocked = calls?.unlocked || (written(true) && written(false));
  const canShowCall = call?.supported && calls?.available && person;
  const videoCall = () => {
    setCallHint("");
    if (!calls.allowed) return setCallHint(t("call.off", { name: person.name }));
    if (!unlocked) return setCallHint(t("call.locked"));
    call.start(id, person);
  };

  const lastMine = [...messages].reverse().find((m) => m.mine);
  const warnings = scamWarnings(messages); // early-scam signals in their messages (money, other apps, links)
  const tip = shareTip(text, messages);
  const seen = lastMine && otherReadAt && new Date(otherReadAt) >= new Date(lastMine.createdAt);
  const status = otherTyping ? t("chat.typing") : presenceKey(person) ? t(presenceKey(person)) : "";

  const renderItem = ({ item: m, index }) => {
    const prev = messages[index - 1];
    const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
    const grouped = prev && !newDay && prev.mine === m.mine;
    const Wrap = seenIds.current.has(m.id) ? View : SlideIn;
    seenIds.current.add(m.id);
    return (
      <View>
        {newDay && <Text style={styles.day}>{dayLabel(m.createdAt, locale)}</Text>}
        <Wrap style={{ marginTop: grouped ? 3 : 10, alignItems: m.kind === "call" ? "center" : m.mine ? "flex-end" : "flex-start" }}>
          <ChatMessage
            m={m}
            time={clock(m.createdAt, locale)}
            picking={picking === m.id}
            onPick={setPicking}
            onReact={react}
            onDelete={remove}
            onOpenPhoto={setPhoto}
            otherName={person?.name ?? ""}
            onReportPhoto={() => setReporting({ reason: "inappropriate", note: "Reported from a photo in the chat" })}
          />
          {m.kind !== "call" && (!grouped || index === messages.length - 1) ? <Text style={styles.time}>{clock(m.createdAt, locale)}</Text> : null}
        </Wrap>
        {warnings.has(m.id) && (
          <ScamWarning kind={warnings.get(m.id)} onReport={() => setReporting({ reason: "fake", note: `Reported from a scam warning (${warnings.get(m.id)})` })} />
        )}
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
        <Pressable
          onPress={() => person && setViewing(true)}
          disabled={!person}
          accessibilityRole="button"
          accessibilityLabel={person ? `${t("swipe.viewProfile")}: ${person.name}` : undefined}
          style={({ pressed }) => [styles.headerPerson, pressed && { opacity: 0.6 }]}
        >
          {person && (
            <View>
              <Avatar person={person} size={42} />
              {person.online && <View style={styles.onlineDot} />}
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.headerName} numberOfLines={1}>
              {person?.name ?? ""} <VerifiedBadge person={person} size={16} />
            </Text>
            {!!status && <Text style={[styles.status, (otherTyping || presenceKey(person) === "presence.now") && { color: otherTyping ? colors.rose : "#059669" }]}>{status}</Text>}
          </View>
        </Pressable>
        {canShowCall && (
          <Pressable onPress={videoCall} disabled={call.busy} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("call.start", { name: person.name })}>
            <Ionicons name="videocam-outline" size={27} color={calls.allowed && unlocked ? colors.rose : c.muted} />
          </Pressable>
        )}
        <Pressable onPress={() => setMenu(!menu)} hitSlop={12} disabled={!person}>
          <Ionicons name="ellipsis-horizontal" size={24} color={c.ink} />
        </Pressable>
      </View>
      {!!callHint && (
        <Pressable onPress={() => setCallHint("")} style={styles.callHint} accessibilityRole="button">
          <Ionicons name="videocam" size={16} color={colors.rose} />
          <Text style={styles.callHintText}>{callHint}</Text>
          <Ionicons name="close" size={16} color={c.muted} />
        </Pressable>
      )}
      {menu && (
        <View style={styles.menu}>
          <Pressable onPress={() => (setMenu(false), setConfirmUnmatch(true))} style={styles.menuItem} accessibilityRole="menuitem">
            <Ionicons name="heart-dislike-outline" size={20} color={c.ink} />
            <Text style={[styles.menuText, { color: c.ink }]}>{t("safety.unmatch")}</Text>
          </Pressable>
          <View style={styles.menuLine} />
          <Pressable onPress={() => (setMenu(false), setReporting({}))} style={styles.menuItem} accessibilityRole="menuitem">
            <Ionicons name="flag-outline" size={20} color={colors.danger} />
            <Text style={styles.menuText}>{t("safety.report")}</Text>
          </Pressable>
          <View style={styles.menuLine} />
          <Pressable onPress={block} style={styles.menuItem} accessibilityRole="menuitem">
            <Ionicons name="ban-outline" size={20} color={colors.danger} />
            <Text style={styles.menuText}>{t("safety.block")}</Text>
          </Pressable>
        </View>
      )}
      {reporting && person && (
        <ReportSheet person={person} reason={reporting.reason} note={reporting.note} onClose={() => setReporting(null)} onDone={() => (setReporting(null), leave())} />
      )}
      <Modal visible={confirmUnmatch} transparent animationType="fade" onRequestClose={() => setConfirmUnmatch(false)}>
        <Pressable style={styles.dialogBackdrop} onPress={() => setConfirmUnmatch(false)}>
          <Pressable style={styles.dialog} onPress={() => {}} accessibilityRole="alert">
            {!!person?.photos?.[0] && <Image source={{ uri: person.photos[0] }} style={styles.dialogPhoto} />}
            <Text style={styles.dialogTitle}>{t("safety.unmatchTitle", { name: person?.name ?? "" })}</Text>
            <Text style={styles.dialogText}>{t("safety.unmatchText")}</Text>
            <Pressable onPress={unmatch} style={styles.dialogPrimary} accessibilityRole="button">
              <Text style={styles.dialogPrimaryText}>{t("safety.unmatch")}</Text>
            </Pressable>
            <Pressable onPress={() => setConfirmUnmatch(false)} style={styles.dialogSecondary} accessibilityRole="button">
              <Text style={styles.dialogSecondaryText}>{t("account.cancel")}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <KeyboardView iosOffset={10}>
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 8, flexGrow: 1 }}
          onLayout={(e) => {
            // The keyboard makes the list shorter: stay at the newest message
            const { height } = e.nativeEvent.layout;
            if (height < listHeight.current) list.current?.scrollToEnd({ animated: false });
            listHeight.current = height;
          }}
          onContentSizeChange={() => {
            // Jump to the newest message when the chat opens; glide for new ones after that
            list.current?.scrollToEnd({ animated: scrolledOnce.current });
            if (messages.length) scrolledOnce.current = true;
          }}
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
        {tip && <Text style={styles.tip}>{t("safety.shareTip")}</Text>}
        <View style={styles.composer}>
          <Pressable onPress={sendPhoto} disabled={uploading} hitSlop={6} accessibilityLabel={t("chat.addPhoto")} style={styles.tool}>
            {uploading ? <ActivityIndicator color={colors.rose} /> : <Ionicons name="image-outline" size={26} color={colors.rose} />}
          </Pressable>
          {gifsEnabled && (
            <Pressable onPress={() => setGifOpen(true)} hitSlop={6} accessibilityLabel={t("chat.searchGifs")} style={styles.gifButton}>
              <Text style={styles.gifText}>GIF</Text>
            </Pressable>
          )}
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
      </KeyboardView>

      <GifPicker visible={gifOpen} onPick={sendGif} onClose={() => setGifOpen(false)} />
      <Modal visible={!!photo} transparent animationType="fade" onRequestClose={() => setPhoto(null)}>
        <Pressable style={styles.viewer} onPress={() => setPhoto(null)} accessibilityLabel={t("swipe.close")}>
          {photo && <Image source={{ uri: photo }} style={styles.viewerImage} resizeMode="contain" />}
        </Pressable>
      </Modal>
      <Modal visible={viewing && !!person} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setViewing(false)}>
        {person && <ProfileDetails person={person} onClose={() => setViewing(false)} />}
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (c) => ({
  screen: { flex: 1, backgroundColor: c.canvas },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: c.surface, borderBottomWidth: 1, borderColor: c.line },
  onlineDot: { position: "absolute", bottom: 0, end: 0, width: 13, height: 13, borderRadius: 7, backgroundColor: "#10b981", borderWidth: 2, borderColor: colors.white },
  headerPerson: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  headerName: { fontFamily: fonts.semibold, fontSize: 17, color: c.ink },
  status: { fontFamily: fonts.regular, fontSize: 12, color: c.muted },
  menu: { position: "absolute", top: 100, end: 16, zIndex: 10, backgroundColor: c.surface, borderRadius: 14, paddingVertical: 4, minWidth: 190, borderWidth: 1, borderColor: c.line, elevation: 6, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 12 },
  menuItem: { flexDirection: "row", gap: 10, alignItems: "center", paddingHorizontal: 16, paddingVertical: 12 },
  tip: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: c.tint, borderTopWidth: 1, borderColor: c.line, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: c.inkSoft },
  callHint: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: c.tint, borderBottomWidth: 1, borderColor: c.line },
  callHintText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: c.ink },
  menuLine: { height: 1, backgroundColor: c.line, marginHorizontal: 12 },
  dialogBackdrop: { flex: 1, backgroundColor: "rgba(10,2,8,0.6)", alignItems: "center", justifyContent: "center", padding: 24 },
  dialog: { width: "100%", maxWidth: 360, backgroundColor: c.surface, borderRadius: 28, padding: 24, alignItems: "center", borderWidth: 1, borderColor: c.line },
  dialogPhoto: { width: 64, height: 64, borderRadius: 32 },
  dialogTitle: { fontFamily: fonts.bold, fontSize: 20, color: c.ink, textAlign: "center", marginTop: 14 },
  dialogText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: c.inkSoft, textAlign: "center", marginTop: 6 },
  dialogPrimary: { alignSelf: "stretch", backgroundColor: colors.rose, borderRadius: 999, paddingVertical: 14, alignItems: "center", marginTop: 22 },
  dialogPrimaryText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 16 },
  dialogSecondary: { alignSelf: "stretch", borderRadius: 999, paddingVertical: 12, alignItems: "center", marginTop: 6 },
  dialogSecondaryText: { color: c.muted, fontFamily: fonts.medium, fontSize: 15 },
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
  tool: { height: 44, justifyContent: "center", paddingHorizontal: 2 },
  gifButton: { height: 28, marginBottom: 8, paddingHorizontal: 6, borderRadius: 7, borderWidth: 2, borderColor: colors.rose, justifyContent: "center" },
  gifText: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.5, color: colors.rose },
  viewer: { flex: 1, backgroundColor: "rgba(0,0,0,0.9)", alignItems: "center", justifyContent: "center", padding: 16 },
  viewerImage: { width: "100%", height: "100%" },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: c.surface, borderTopWidth: 1, borderColor: c.line },
  input: { flex: 1, maxHeight: 120, backgroundColor: c.tint, borderRadius: 24, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12, fontSize: 16, fontFamily: fonts.regular, color: c.ink, textAlign: I18nManager.isRTL ? "right" : "left" },
  send: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
});
