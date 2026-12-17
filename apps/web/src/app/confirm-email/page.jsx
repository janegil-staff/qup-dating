// apps/web/src/app/confirm-email/page.jsx
// Confirming the email, from the profile: type the 6-digit code from the email. Optional; earns a badge.
import { AuthPage } from "@/components/auth/AuthPage";
import { ConfirmEmailForm } from "@/components/auth/ConfirmEmailForm";

export default function Page() {
  return (
    <AuthPage titleKey="confirm.title" textKey="confirm.lead">
      <ConfirmEmailForm />
    </AuthPage>
  );
}
