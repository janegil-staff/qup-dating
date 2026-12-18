// apps/web/src/app/global-error.jsx
// Last resort when the whole page crashes: report it, and offer a reload instead of a blank screen.
"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({ error }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#120810", color: "#f7edf2", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ textAlign: "center", padding: 24 }}>
          <p style={{ fontSize: 40, margin: 0, color: "#ec1c5c" }} aria-hidden="true">
            ♥
          </p>
          <h1 style={{ fontSize: 22, margin: "12px 0 8px" }}>Something went wrong</h1>
          <p style={{ margin: "0 0 20px", color: "#a58c9a" }}>Reload the page to try again.</p>
          <button
            onClick={() => window.location.reload()}
            style={{ border: 0, borderRadius: 999, padding: "12px 22px", background: "#ec1c5c", color: "white", fontSize: 15, fontWeight: 600, cursor: "pointer" }}
          >
            Reload
          </button>
        </main>
      </body>
    </html>
  );
}
