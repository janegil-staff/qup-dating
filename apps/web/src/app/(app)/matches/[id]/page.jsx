// apps/web/src/app/(app)/matches/[id]/page.jsx
"use client";

import { VerifiedBadge } from "@/components/profile/VerifiedBadge";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { errorKey } from "@qup-dating/shared/i18n";
import { dayLabel, erasedMessage as erased, presenceKey, timeAgo } from "@qup-dating/shared/realtime";
import { useI18n } from "@/lib/i18n-client";
import { useRealtime, useRealtimeContext } from "@/lib/realtime";
import { api } from "@/lib/api";
import { Avatar } from "@/components/Avatar";
import { ProfileCard } from "@/components/profile/ProfileCard";
import { Message } from "@/components/chat/Message";
import { GifPicker } from "@/components/chat/GifPicker";
import { sendChatPhoto } from "@qup-dating/shared/api";
import { useCall } from "@/components/call/CallProvider";
import { CallIcon } from "@/components/call/CallIcons";
import { ReportSheet } from "@/components/safety/ReportSheet";
import { ScamWarning } from "@/components/safety/ScamWarning";
import { scamWarnings, shareTip } from "@qup-dating/shared/safety";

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
  const [gifsEnabled, setGifsEnabled] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photo, setPhoto] = useState(null); // full-size photo being viewed
  const [calls, setCalls] = useState(null); // { available, allowed, unlocked } for video calls
  const [callHint, setCallHint] = useState("");
  const [reporting, setReporting] = useState(null); // { reason, note } while the report sheet is open
  const [viewing, setViewing] = useState(false); // their full profile, opened from the header
  const [expanded, setExpanded] = useState(false);
  const openProfile = () => (setExpanded(false), setViewing(true));
  useEffect(() => {
    if (!viewing) return;
    const onKey = (e) => e.key === "Escape" && setViewing(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [viewing]);
  const call = useCall();
  const fileInput = useRef(null);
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
      setCalls(r.calls ?? null);
      setMessages(r.messages);
      markRead();
    } catch {
      router.replace("/messages");
    }
  }, [id, router, markRead]);

  useEffect(() => {
    load();
  }, [load, realtime?.connected]); // reload after a reconnect, in case something was missed

  useEffect(() => {
    api
      .gifsEnabled()
      .then(setGifsEnabled)
      .catch(() => {});
  }, []);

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
  useRealtime("message:reaction", ({ matchId, messageId, reactions }) => {
    if (matchId === id) setMessages((list) => list.map((m) => (m.id === messageId ? { ...m, reactions } : m)));
  });
  useRealtime("message:deleted", ({ matchId, messageId }) => {
    if (matchId === id) setMessages((list) => list.map((m) => (m.id === messageId ? erased(m) : m)));
  });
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

  const sendGif = async (gif) => {
    setGifOpen(false);
    setError("");
    try {
      const { message } = await api.sendGif(id, gif.gif ? { id: gif.id, ...gif.gif } : gif);
      add([message]);
    } catch (err) {
      setError(t(errorKey(err)));
    }
  };

  const sendPhoto = async (file) => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const { message } = await sendChatPhoto(api, id, file);
      add([message]);
    } catch (err) {
      setError(t(errorKey(err)));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const react = async (m, emoji) => {
    // show it at once; the server's answer (and the live event) confirm it
    const others = (m.reactions ?? []).filter((r) => !r.mine);
    setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, reactions: emoji ? [...others, { emoji, mine: true }] : others } : x)));
    try {
      const { reactions } = await api.react(id, m.id, emoji);
      setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, reactions } : x)));
    } catch {}
  };

  // Deleted for both: shown at once, put back if the server says no
  const remove = async (m) => {
    setMessages((list) => list.map((x) => (x.id === m.id ? erased(x) : x)));
    try {
      await api.deleteMessage(id, m.id);
    } catch {
      setMessages((list) => list.map((x) => (x.id === m.id ? m : x)));
    }
  };

  const block = async () => {
    await api.block(person.id).catch(() => {});
    router.replace("/messages");
  };

  // Unmatch: ends the match for both without blocking, after asking once
  const [confirmUnmatch, setConfirmUnmatch] = useState(false);
  const unmatch = async () => {
    await api.unmatch(id).catch(() => {});
    router.replace("/messages");
  };
  useRealtime("match:ended", ({ matchId }) => matchId === id && router.replace("/messages")); // they unmatched

  if (!person) return <p className="py-20 text-center text-muted">…</p>;

  // Calls unlock once you've both written; checked here too, so the button works right after their first reply
  const written = (mine) => messages.some((m) => m.mine === mine && m.kind !== "call");
  const unlocked = calls?.unlocked || (written(true) && written(false));
  const videoCall = () => {
    setCallHint("");
    if (!calls.allowed) return setCallHint(t("call.off", { name: person.name }));
    if (!unlocked) return setCallHint(t("call.locked"));
    call?.start(id, person);
  };

  const lastMine = [...messages].reverse().find((m) => m.mine);
  const warnings = scamWarnings(messages); // early-scam signals in their messages (money, other apps, links)
  const tip = shareTip(text, messages);
  const seen = lastMine && otherReadAt && new Date(otherReadAt) >= new Date(lastMine.createdAt);
  const seenAt = (() => {
    if (!seen) return "";
    const d = new Date(otherReadAt);
    const today = d.toDateString() === new Date().toDateString();
    return today
      ? d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
      : d.toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  })();

  return (
    <div className="-mx-4 -my-6 flex h-[calc(100dvh-57px)] flex-col overflow-hidden bg-surface sm:mx-0 sm:my-0 sm:h-[calc(100dvh-7rem)] sm:rounded-3xl sm:shadow">
      <header className="relative flex items-center gap-3 border-b border-line px-4 py-3">
        <Link href="/messages" className="rounded-full p-1 text-xl text-muted hover:bg-tint rtl:-scale-x-100" aria-label={t("nav.messages")}>
          ←
        </Link>
        <button
          type="button"
          onClick={openProfile}
          aria-label={`${t("swipe.viewProfile")}: ${person.name}`}
          title={t("swipe.viewProfile")}
          className="group -my-1 flex min-w-0 flex-1 items-center gap-3 rounded-2xl py-1 pe-3 text-start transition hover:bg-tint"
        >
          <span className="relative shrink-0">
            <span className="block size-11 overflow-hidden rounded-full ring-2 ring-transparent transition group-hover:ring-rose/60">
              <Avatar person={person} size="lg" />
            </span>
            {person.online && <span className="absolute bottom-0 end-0 size-3 rounded-full bg-emerald-500 ring-2 ring-white" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1 font-semibold">
              <span className="truncate">{person.name}</span>
              <VerifiedBadge person={person} className="size-4.5" />
            </span>
            <span className={`block text-xs ${person.online ? "text-emerald-600" : "text-muted"}`}>
              {otherTyping ? <span className="text-brand-600">{t("chat.typing")}</span> : presenceKey(person) ? t(presenceKey(person)) : ""}
            </span>
          </span>
        </button>
        {calls?.available && (
          <button
            onClick={videoCall}
            disabled={call?.busy}
            aria-label={t("call.start", { name: person.name })}
            title={t("call.start", { name: person.name })}
            className={`grid size-10 place-items-center rounded-full transition ${calls.allowed && unlocked ? "text-brand-600 hover:bg-tint" : "text-muted/60 hover:bg-tint"}`}
          >
            <CallIcon name="video" className="size-6" />
          </button>
        )}
        <button onClick={() => setMenu(!menu)} className="rounded-full px-2 py-1 text-xl text-muted hover:bg-tint" aria-label="…">
          ⋯
        </button>
        {menu && (
          <div role="menu" className="absolute end-4 top-14 z-10 flex min-w-44 flex-col overflow-hidden rounded-xl bg-surface py-1 text-sm font-semibold shadow-lg ring-1 ring-line">
            <button role="menuitem" onClick={() => (setMenu(false), setConfirmUnmatch(true))} className="px-4 py-2.5 text-start text-ink hover:bg-tint">
              {t("safety.unmatch")}
            </button>
            <button role="menuitem" onClick={() => (setMenu(false), setReporting({}))} className="px-4 py-2.5 text-start text-red-600 hover:bg-tint">
              {t("safety.report")}
            </button>
            <button role="menuitem" onClick={block} className="px-4 py-2.5 text-start text-red-600 hover:bg-tint">
              {t("safety.block")}
            </button>
          </div>
        )}
        {confirmUnmatch && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgb(10_2_8/0.6)] p-4 sm:items-center" onClick={() => setConfirmUnmatch(false)}>
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="unmatch-title"
              aria-describedby="unmatch-text"
              onClick={(e) => e.stopPropagation()}
              className="sheet-up w-full max-w-sm rounded-[28px] bg-surface p-6 text-center text-ink shadow-2xl ring-1 ring-line"
            >
              <span className="mx-auto block size-16 overflow-hidden rounded-full">
                <Avatar person={person} size="lg" />
              </span>
              <h2 id="unmatch-title" className="mt-4 text-xl font-bold">
                {t("safety.unmatchTitle", { name: person.name })}
              </h2>
              <p id="unmatch-text" className="mt-2 text-ink-soft">
                {t("safety.unmatchText")}
              </p>
              <div className="mt-6 flex flex-col gap-2">
                <button autoFocus onClick={unmatch} className="rounded-full bg-rose py-3 font-semibold text-white hover:bg-rose-dark">
                  {t("safety.unmatch")}
                </button>
                <button onClick={() => setConfirmUnmatch(false)} className="rounded-full py-3 font-medium text-muted hover:bg-tint">
                  {t("account.cancel")}
                </button>
              </div>
            </div>
          </div>
        )}
      </header>
      {callHint && (
        <button onClick={() => setCallHint("")} className="flex items-center gap-2 border-b border-line bg-tint px-4 py-2.5 text-start text-sm text-ink-soft">
          <CallIcon name="video" className="size-4 shrink-0 text-brand-600" />
          <span className="flex-1">{callHint}</span>
          <span aria-hidden="true" className="text-muted">×</span>
        </button>
      )}

      <div className="flex-1 space-y-1.5 overflow-y-auto bg-tint/40 px-4 py-5">
        {messages.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="block size-24 overflow-hidden rounded-full ring-4 ring-white shadow">
              <Avatar person={person} size="lg" />
            </span>
            <p className="text-muted">{t("chat.sayHi", { name: person.name })}</p>
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
          const grouped = prev && !newDay && prev.mine === m.mine;
          return (
            <Fragment key={m.id}>
              {newDay && (
                <p className="py-3 text-center text-xs font-medium text-muted">{dayLabel(m.createdAt, locale)}</p>
              )}
              <div className={`bubble-in flex flex-col ${grouped ? "" : "pt-1.5"}`}>
                <Message
                  m={m}
                  time={new Date(m.createdAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
                  onReact={react}
                  onDelete={remove}
                  onOpenPhoto={setPhoto}
                  otherName={person.name}
                  onReportPhoto={() => setReporting({ reason: "inappropriate", note: "Reported from a photo in the chat" })}
                />
              </div>
              {m === lastMine && (
                <p className="flex items-center justify-end gap-1.5 pe-1 pt-1 text-xs" aria-live="polite">
                  {seen ? (
                    <>
                      <span className="block size-4 overflow-hidden rounded-full ring-1 ring-line">
                        <Avatar person={person} size="lg" />
                      </span>
                      <ReadTicks double className="h-3.5 w-5 text-rose" />
                      <span className="font-semibold text-rose">{t("chat.seen")}</span>
                      <span className="text-muted">{seenAt}</span>
                    </>
                  ) : (
                    <>
                      <ReadTicks className="h-3.5 w-5 text-muted" />
                      <span className="text-muted">{t("chat.sent")}</span>
                    </>
                  )}
                </p>
              )}
              {warnings.has(m.id) && (
                <ScamWarning kind={warnings.get(m.id)} onReport={() => setReporting({ reason: "fake", note: `Reported from a scam warning (${warnings.get(m.id)})` })} />
              )}
            </Fragment>
          );
        })}
        {otherTyping && (
          <div className="bubble-in flex justify-start pt-1.5" aria-label={t("chat.typing")}>
            <span className="flex gap-1 rounded-3xl rounded-es-lg bg-surface px-4 py-3.5 shadow-sm ring-1 ring-line">
              <span className="typing-dot size-2 rounded-full bg-brand-500" />
              <span className="typing-dot size-2 rounded-full bg-brand-500" />
              <span className="typing-dot size-2 rounded-full bg-brand-500" />
            </span>
          </div>
        )}
        <div ref={bottom} />
      </div>

      {error && <p className="px-4 pt-2 text-sm text-red-600">{error}</p>}
      {tip && <p className="border-t border-line bg-tint px-4 py-2.5 text-sm text-ink-soft">{t("safety.shareTip")}</p>}
      {gifOpen && <GifPicker onPick={sendGif} onClose={() => setGifOpen(false)} />}
      <form onSubmit={send} className="flex items-center gap-1.5 border-t border-line bg-surface p-3">
        <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => sendPhoto(e.target.files?.[0])} />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={uploading}
          aria-label={t("chat.addPhoto")}
          title={t("chat.addPhoto")}
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-brand-600 transition hover:bg-tint disabled:opacity-50"
        >
          {uploading ? (
            <span className="size-5 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
          ) : (
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
              <rect x="3" y="5" width="18" height="14" rx="3" />
              <circle cx="9" cy="10" r="1.8" />
              <path d="m21 16-5.5-5.5L6 19" />
            </svg>
          )}
        </button>
        {gifsEnabled && (
          <button
            type="button"
            onClick={() => setGifOpen(!gifOpen)}
            aria-label={t("chat.searchGifs")}
            aria-expanded={gifOpen}
            className={`flex h-8 shrink-0 items-center rounded-lg px-2 text-xs font-extrabold tracking-wide ring-2 transition ${gifOpen ? "bg-brand-600 text-white ring-brand-600" : "text-brand-600 ring-brand-600/70 hover:bg-tint"}`}
          >
            GIF
          </button>
        )}
        <input
          value={text}
          onChange={(e) => onType(e.target.value)}
          placeholder={t("chat.placeholder")}
          maxLength={2000}
          className="flex-1 rounded-full bg-tint px-5 py-3 outline-none ring-brand-500/30 focus:ring-4"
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

      {reporting && (
        <ReportSheet person={person} reason={reporting.reason} note={reporting.note} onClose={() => setReporting(null)} onDone={() => router.replace("/messages")} />
      )}
      {viewing && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setViewing(false)}
          role="dialog"
          aria-modal="true"
          aria-label={person.name}
        >
          <div className="pop-in card-size relative" onClick={(e) => e.stopPropagation()}>
            <ProfileCard person={person} expanded={expanded} onExpand={setExpanded} />
          </div>
          <button
            type="button"
            onClick={() => setViewing(false)}
            className="rounded-full bg-surface px-7 py-2.5 font-semibold text-ink shadow-xl ring-1 ring-line transition hover:bg-tint"
          >
            {t("swipe.close")}
          </button>
        </div>
      )}
      {photo && (
        <button type="button" onClick={() => setPhoto(null)} className="fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/85 p-6" aria-label={t("swipe.close")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="" className="max-h-full max-w-full rounded-2xl object-contain shadow-2xl" />
        </button>
      )}
    </div>
  );
}

/** One tick = sent, two ticks = seen. */
function ReadTicks({ double = false, className = "" }) {
  return (
    <svg viewBox="0 0 20 14" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={double ? "M1.5 7.5 5 11 12 3.5" : "M4 7.5 7.5 11 14.5 3.5"} />
      {double && <path d="M9.5 10.2 10.3 11 17.5 3.5" />}
    </svg>
  );
}
