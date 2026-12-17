// apps/web/src/app/(app)/matches/page.jsx
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { Avatar } from "@/components/Avatar";

export default function MatchesPage() {
  const t = useT();
  const [matches, setMatches] = useState(null);

  useEffect(() => {
    api.matches().then((r) => setMatches(r.matches)).catch(() => setMatches([]));
  }, []);

  if (!matches) return <p className="py-20 text-center text-slate-400">…</p>;
  if (!matches.length) return <p className="rounded-3xl bg-white p-8 text-center text-slate-500 shadow">{t("chat.empty")}</p>;

  return (
    <ul className="space-y-2">
      {matches.map((m) => (
        <li key={m.id}>
          <Link href={`/matches/${m.id}`} className="flex items-center gap-4 rounded-2xl bg-white p-3 shadow-sm hover:shadow">
            <Avatar person={m.person} />
            <div>
              <p className="font-semibold">{m.person.name}, {m.person.age}</p>
              {m.person.bio && <p className="line-clamp-1 text-sm text-slate-500">{m.person.bio}</p>}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
