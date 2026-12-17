// apps/mobile/src/app/chat/[id].jsx
import { useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { colors } from "../../lib/theme";

const POLL_MS = 4000; // swap for Socket.IO later

export default function Chat() {
  const t = useT();
  const { api } = useAuth();
  const { id } = useLocalSearchParams();
  const [person, setPerson] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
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
    await api.block(person.id).catch(() => {});
    router.back();
  };

  return (
    <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: colors.white }}>
      <Stack.Screen
        options={{
          title: person?.name ?? "",
          headerRight: () =>
            person && (
              <Pressable onPress={block}>
                <Text style={{ color: colors.danger }}>{t("safety.block")}</Text>
              </Pressable>
            ),
        }}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 12, gap: 6 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) => (
            <View style={[styles.bubble, item.mine ? styles.mine : styles.theirs]}>
              <Text style={{ color: item.mine ? colors.white : colors.text, fontSize: 16 }}>{item.text}</Text>
            </View>
          )}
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
          />
          <Pressable onPress={send} style={styles.send}>
            <Text style={styles.sendText}>{t("chat.send")}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bubble: { maxWidth: "78%", borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 },
  mine: { alignSelf: "flex-end", backgroundColor: colors.brand },
  theirs: { alignSelf: "flex-start", backgroundColor: "#f1f5f9" },
  composer: { flexDirection: "row", gap: 8, padding: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  input: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, color: colors.text },
  send: { backgroundColor: colors.brand, borderRadius: 999, paddingHorizontal: 18, justifyContent: "center" },
  sendText: { color: colors.white, fontWeight: "700" },
  error: { color: colors.danger, paddingHorizontal: 12 },
});
