// apps/mobile/src/app/chat/[id].jsx
import { useEffect, useRef, useState } from "react";
import { FlatList, I18nManager, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { useI18n } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { clock } from "../../lib/time";
import { colors, fonts, gradients } from "../../lib/theme";
import { Avatar } from "../../components/Avatar";

const POLL_MS = 4000; // swap for Socket.IO later

export default function Chat() {
  const { t, locale } = useI18n();
  const { api } = useAuth();
  const { id } = useLocalSearchParams();
  const [person, setPerson] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const last = useRef(null);
  const list = useRef(null);

  useEffect(() => {
    api.matches().then((r) => {
      const m = r.matches.find((x) => x.id === id);
      if (!m) router.back();
      else setPerson(m.person);
    });

    let stop = false;
    const poll = async () => {
      try {
        const { messages: fresh } = await api.messages(id, last.current);
        if (!stop && fresh.length) {
          last.current = fresh.at(-1).createdAt;
          setMessages((prev) => [...prev, ...fresh.filter((f) => !prev.some((p) => p.id === f.id))]);
        }
      } catch {}
    };
    poll();
    const timer = setInterval(poll, POLL_MS);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [api, id]);

  const send = async () => {
    if (!text.trim()) return;
    setError("");
    try {
      const { message } = await api.sendMessage(id, text);
      last.current = message.createdAt;
      setMessages((prev) => [...prev, message]);
      setText("");
    } catch (err) {
      setError(t(errorKey(err)));
    }
  };

  const block = async () => {
    setMenu(false);
    await api.block(person.id).catch(() => {});
    router.back();
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name={I18nManager.isRTL ? "arrow-forward" : "arrow-back"} size={26} color={colors.plum} />
        </Pressable>
        <View style={styles.headerPerson}>
          {person && <Avatar person={person} size={40} />}
          <Text style={styles.headerName} numberOfLines={1}>
            {person?.name ?? ""}
          </Text>
        </View>
        <Pressable onPress={() => setMenu(!menu)} hitSlop={12} disabled={!person}>
          <Ionicons name="ellipsis-horizontal" size={24} color={colors.plum} />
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
          contentContainerStyle={{ padding: 16, gap: 10 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) =>
            item.mine ? (
              <View style={{ alignSelf: "flex-end", maxWidth: "80%" }}>
                <LinearGradient colors={gradients.rose} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.bubble, styles.mine]}>
                  <Text style={[styles.bubbleText, { color: colors.white }]}>{item.text}</Text>
                </LinearGradient>
                <Text style={[styles.time, { textAlign: "right" }]}>{clock(item.createdAt, locale)}</Text>
              </View>
            ) : (
              <View style={styles.theirsRow}>
                {person && <Avatar person={person} size={30} />}
                <View style={{ maxWidth: "78%" }}>
                  <View style={[styles.bubble, styles.theirs]}>
                    <Text style={styles.bubbleText}>{item.text}</Text>
                  </View>
                  <Text style={styles.time}>{clock(item.createdAt, locale)}</Text>
                </View>
              </View>
            )
          }
        />
        {!!error && <Text style={styles.error}>{error}</Text>}
        <View style={styles.composer}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t("chat.placeholder")}
            placeholderTextColor={colors.muted}
            maxLength={2000}
            style={styles.input}
            onSubmitEditing={send}
            returnKeyType="send"
          />
          <Pressable onPress={send} accessibilityLabel={t("chat.send")}>
            <LinearGradient colors={gradients.rose} style={styles.send}>
              <Ionicons name="send" size={20} color={colors.white} style={I18nManager.isRTL && { transform: [{ scaleX: -1 }] }} />
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.blush },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border },
  headerPerson: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  headerName: { fontFamily: fonts.semibold, fontSize: 18, color: colors.plum },
  menu: { position: "absolute", top: 100, end: 16, zIndex: 10, flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: colors.white, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, elevation: 6, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 12 },
  menuText: { fontFamily: fonts.medium, fontSize: 16, color: colors.danger },
  theirsRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, alignSelf: "flex-start" },
  bubble: { borderRadius: 20, paddingHorizontal: 16, paddingVertical: 11 },
  mine: { borderBottomRightRadius: 6 },
  theirs: { backgroundColor: colors.white, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: colors.border },
  bubbleText: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: colors.plum },
  time: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted, marginTop: 4, marginHorizontal: 4 },
  error: { color: colors.danger, paddingHorizontal: 16, fontFamily: fonts.medium },
  composer: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: colors.white, borderTopWidth: 1, borderColor: colors.border },
  input: { flex: 1, backgroundColor: colors.blush, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12, fontSize: 16, fontFamily: fonts.regular, color: colors.plum, textAlign: I18nManager.isRTL ? "right" : "left" },
  send: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
});
