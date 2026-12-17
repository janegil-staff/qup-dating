// apps/web/src/app/forgot-password/page.jsx
import { AuthPage } from "@/components/auth/AuthPage";
import { ForgotForm } from "@/components/auth/PasswordForms";

export default function Page() {
  return (
    <AuthPage titleKey="auth.resetTitle" textKey="auth.resetText">
      <ForgotForm />
    </AuthPage>
  );
}
