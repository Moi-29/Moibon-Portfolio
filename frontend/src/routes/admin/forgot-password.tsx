import { ForgotPasswordForm } from "@/features/auth/forms";

export function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-lg font-semibold text-ivory">Reset password</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Enter your account email to receive a single-use reset link.</p>
      <ForgotPasswordForm />
    </>
  );
}
