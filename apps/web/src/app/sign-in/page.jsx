// apps/web/src/app/sign-in/page.jsx
import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { LanguageSelect } from "@/components/LanguageSelect";

export default function Page() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-gradient-to-br from-brand-500 to-brand-900 px-4 py-10">
      <Link href="/" className="text-2xl font-extrabold text-white">
        ♥ Qup Dating
      </Link>
      <div className="w-full max-w-sm">
        <AuthForm mode="signIn" />
      </div>
      <LanguageSelect />
    </main>
  );
}
