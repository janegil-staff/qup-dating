// apps/web/src/components/auth/GoogleButton.jsx
// Google's own "Continue with Google" button (Google Identity Services). Google draws it in the visitor's
// language, in its dark style on the dark theme; we only get the ID token, which the API checks. Hidden when NEXT_PUBLIC_GOOGLE_CLIENT_ID isn't set.
"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/lib/theme";

export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const SCRIPT = "https://accounts.google.com/gsi/client";

let loading = null;
function loadGoogle() {
  loading ??= new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      loading = null;
      reject(new Error("Google sign-in didn't load"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export function GoogleButton({ locale, onToken }) {
  const box = useRef(null);
  const handler = useRef(onToken);
  handler.current = onToken;
  const [width, setWidth] = useState(0);
  const { resolved } = useTheme();

  // The button has a fixed width in pixels, so follow the form's width (max 400, Google's limit)
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () =>
      setWidth(Math.min(400, Math.round(el.getBoundingClientRect().width)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !width) return;
    let live = true;
    loadGoogle()
      .then(() => {
        if (!live || !box.current) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: ({ credential }) => handler.current(credential),
          ux_mode: "popup",
          use_fedcm_for_prompt: true,
        });
        box.current.innerHTML = "";
        window.google.accounts.id.renderButton(box.current, {
          theme: resolved === "dark" ? "filled_black" : "outline",
          size: "large",
          shape: "pill",
          text: "continue_with",
          width,
          locale,
        });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [width, locale, resolved]);

  if (!GOOGLE_CLIENT_ID) return null;
  return <div ref={box} className="flex min-h-11 w-full justify-center" />;
}
