// apps/web/src/app/confirm-email/page.jsx
// After sign-up with email and password: type the 6-digit code from the email.
import { AuthPage } from "@/components/auth/AuthPage";
import { ConfirmEmailForm } from "@/components/auth/ConfirmEmailForm";

export default function Page() {
  return (
    <AuthPage titleKey="confirm.title" textKey="confirm.lead">
      <ConfirmEmailForm />
    </AuthPage>
  );
}
