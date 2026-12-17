// apps/web/src/app/(app)/matches/[id]/page.jsx
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { errorKey } from "@qup-dating/shared/i18n";
import { dayLabel, timeAgo } from "@qup-dating/shared/realtime";
import { useI18n } from "@/lib/i18n-client";
import { useRealtime, useRealtimeContext } from "@/lib/realtime";
import { api } from "@/lib/api";
import { Avatar } from "@/components/Avatar";

const TYPING_IDLE_MS = 3000;

export default function ChatPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { id } = useParams();
  const realtime = useRealtimeContext();
  const [person, setPerson] = useState(null);
  const [messages, setMessages] = useState([]);
  const [otherReadAt, setOtherReadAt] = useState(null);
  const [otherTyping, setOtherTyping] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const bottom = useRef(null);
  const typingTimer = useRef(null);
  const typingSent = useRef(false);
  const theirTypingTimer = useRef(null);

  const add = (list) => setMessages((prev) => [...prev, ...list.filter((m) => !prev.some((p) => p.id === m.id))]);

  const markRead = useCallback(() => {
    if (document.visibilityState === "visible") realtime?.emit("read", { matchId: id });
  }, [id, realtime]);

  const load = useCallback(async () => {
    try {
      const r = await api.messages(id);
      setPerson(r.person);
      setOtherReadAt(r.otherReadAt);
      setMessages(r.messages);
      markRead();
    } catch {
      router.replace("/matches");
    }
  }, [id, router, markRead]);

  useEffect(() => {
    load();
  }, [load, realtime?.connected]); // reload after a reconnect, in case something was missed

  useEffect(() => {
    document.addEventListener("visibilitychange", markRead);
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [markRead]);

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
  useRealtime("presence", ({ userId, online, lastActiveAt }) =>
    setPerson((p) => (p && p.id === userId ? { ...p, online, lastActiveAt } : p))
  );

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); // returns a Promise in newer browsers; don't return it
  }, [messages.length, otherTyping]);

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

  const send = async (e) => {
    e.preventDefault();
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
    await api.block(person.id).catch(() => {});
    router.replace("/matches");
  };

  if (!person) return <p className="py-20 text-center text-slate-400">…</p>;

  const lastMine = [...messages].reverse().find((m) => m.mine);
  const seen = lastMine && otherReadAt && new Date(otherReadAt) >= new Date(lastMine.createdAt);

  return (
    <div className="flex h-[calc(100dvh-7rem)] flex-col overflow-hidden rounded-3xl bg-white shadow">
      <header className="relative flex items-center gap-3 border-b border-brand-100 px-4 py-3">
        <Link href="/matches" className="rounded-full p-1 text-xl text-slate-500 hover:bg-brand-50 rtl:-scale-x-100" aria-label={t("nav.matches")}>
          ←
        </Link>
        <span className="relative">
          <span className="block size-11 overflow-hidden rounded-full">
            <Avatar person={person} size="lg" />
          </span>
          {person.online && <span className="absolute bottom-0 end-0 size-3 rounded-full bg-emerald-500 ring-2 ring-white" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{person.name}</span>
          <span className={`block text-xs ${person.online ? "text-emerald-600" : "text-slate-400"}`}>
            {otherTyping ? <span className="text-brand-600">{t("chat.typing")}</span> : person.online ? t("chat.online") : person.lastActiveAt ? t("chat.lastActive", { time: timeAgo(person.lastActiveAt, locale) }) : ""}
          </span>
        </span>
        <button onClick={() => setMenu(!menu)} className="rounded-full px-2 py-1 text-xl text-slate-500 hover:bg-brand-50" aria-label="…">
          ⋯
        </button>
        {menu && (
          <button onClick={block} className="absolute end-4 top-14 z-10 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-red-600 shadow-lg ring-1 ring-brand-100">
            {t("safety.block")}
          </button>
        )}
      </header>

      <div className="flex-1 space-y-1.5 overflow-y-auto bg-brand-50/40 px-4 py-5">
        {messages.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="block size-24 overflow-hidden rounded-full ring-4 ring-white shadow">
              <Avatar person={person} size="lg" />
            </span>
            <p className="text-slate-500">{t("chat.sayHi", { name: person.name })}</p>
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
          const grouped = prev && !newDay && prev.mine === m.mine;
          return (
            <Fragment key={m.id}>
              {newDay && (
                <p className="py-3 text-center text-xs font-medium text-slate-400">{dayLabel(m.createdAt, locale)}</p>
              )}
              <div className={`bubble-in flex ${m.mine ? "justify-end" : "justify-start"} ${grouped ? "" : "pt-1.5"}`}>
                <p
                  title={new Date(m.createdAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
                  className={`max-w-[75%] whitespace-pre-wrap break-words px-4 py-2.5 text-[15px] leading-snug ${
                    m.mine
                      ? "rounded-3xl rounded-ee-lg bg-gradient-to-br from-[#ff4f86] to-[#ec1c5c] text-white shadow-[0_6px_16px_-8px_rgba(236,28,92,0.7)]"
                      : "rounded-3xl rounded-es-lg bg-white text-slate-800 shadow-sm ring-1 ring-brand-100"
                  }`}
                >
                  {m.text}
                </p>
              </div>
              {m === lastMine && seen && (
                <p className="flex items-center justify-end gap-1.5 pe-1 text-xs text-slate-400">
                  <span className="block size-4 overflow-hidden rounded-full">
                    <Avatar person={person} size="lg" />
                  </span>
                  {t("chat.seen")}
                </p>
              )}
            </Fragment>
          );
        })}
        {otherTyping && (
          <div className="bubble-in flex justify-start pt-1.5" aria-label={t("chat.typing")}>
            <span className="flex gap-1 rounded-3xl rounded-es-lg bg-white px-4 py-3.5 shadow-sm ring-1 ring-brand-100">
              <span className="typing-dot size-2 rounded-full bg-brand-500" />
              <span className="typing-dot size-2 rounded-full bg-brand-500" />
              <span className="typing-dot size-2 rounded-full bg-brand-500" />
            </span>
          </div>
        )}
        <div ref={bottom} />
      </div>

      {error && <p className="px-4 pt-2 text-sm text-red-600">{error}</p>}
      <form onSubmit={send} className="flex items-center gap-2 border-t border-brand-100 bg-white p-3">
        <input
          value={text}
          onChange={(e) => onType(e.target.value)}
          placeholder={t("chat.placeholder")}
          maxLength={2000}
          className="flex-1 rounded-full bg-brand-50 px-5 py-3 outline-none ring-brand-500/30 focus:ring-4"
        />
        <button
          disabled={!text.trim()}
          aria-label={t("chat.send")}
          className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ff4f86] to-[#ec1c5c] text-white shadow-[0_8px_20px_-8px_rgba(236,28,92,0.8)] transition enabled:hover:scale-105 disabled:opacity-40"
        >
          <svg viewBox="0 0 24 24" className="size-5 rtl:-scale-x-100" fill="currentColor" aria-hidden="true">
            <path d="M3.4 20.4 21 12 3.4 3.6 3.3 10l12.4 2-12.4 2z" />
          </svg>
        </button>
      </form>
    </div>
  );
}
