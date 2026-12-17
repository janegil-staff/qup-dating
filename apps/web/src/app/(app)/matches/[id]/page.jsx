// apps/web/src/app/(app)/matches/[id]/page.jsx
"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { errorKey } from "@qup-dating/shared/i18n";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { Avatar } from "@/components/Avatar";

const POLL_MS = 4000; // swap for Socket.IO later

export default function ChatPage() {
  const t = useT();
  const router = useRouter();
  const { id } = useParams();
  const [person, setPerson] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const last = useRef(null);
  const bottom = useRef(null);

  useEffect(() => {
    api.matches().then((r) => {
      const m = r.matches.find((x) => x.id === id);
      if (!m) router.replace("/matches");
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
  }, [id, router]);

  useEffect(() => bottom.current?.scrollIntoView({ behavior: "smooth" }), [messages]);

  const send = async (e) => {
    e.preventDefault();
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
    await api.block(person.id);
    router.replace("/matches");
  };

  if (!person) return <p className="py-20 text-center text-slate-400">…</p>;

  return (
    <div className="flex h-[calc(100dvh-7rem)] flex-col rounded-3xl bg-white shadow">
      <div className="flex items-center gap-3 border-b border-slate-100 p-3">
        <Avatar person={person} size="sm" />
        <p className="flex-1 font-semibold">{person.name}</p>
        <button onClick={block} className="text-xs text-slate-400 hover:text-red-600">{t("safety.block")}</button>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
            <p className={`max-w-[75%] whitespace-pre-wrap rounded-2xl px-3 py-2 ${m.mine ? "bg-brand-600 text-white" : "bg-slate-100"}`}>{m.text}</p>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      {error && <p className="px-4 text-sm text-red-600">{error}</p>}
      <form onSubmit={send} className="flex gap-2 border-t border-slate-100 p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("chat.placeholder")}
          maxLength={2000}
          className="flex-1 rounded-full border border-slate-200 px-4 py-2 outline-none focus:border-brand-500"
        />
        <button className="rounded-full bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700">{t("chat.send")}</button>
      </form>
    </div>
  );
}
