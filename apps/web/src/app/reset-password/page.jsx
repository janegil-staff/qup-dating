// apps/web/src/app/reset-password/page.jsx
// The link in the reset email lands here: /reset-password?token=…
import { AuthPage } from "@/components/auth/AuthPage";
import { ResetForm } from "@/components/auth/PasswordForms";

export const metadata = { referrer: "no-referrer" }; // keep the token out of Referer headers

export default async function Page({ searchParams }) {
  const { token } = await searchParams;
  return (
    <AuthPage titleKey="auth.newPasswordTitle" textKey="errors.passwordShort">
      <ResetForm token={typeof token === "string" ? token : ""} />
    </AuthPage>
  );
}
