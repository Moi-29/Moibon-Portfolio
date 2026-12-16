import { Link } from "@/lib/router";
import { useSearchParams } from "react-router";
import { ResetPasswordForm } from "@/features/auth/forms";

export function ResetPasswordPage() {
  const [sp] = useSearchParams();
  const token = sp.get("token") ?? undefined;
  const email = sp.get("email") ?? undefined;
  return (
    <>
      <h1 className="text-lg font-semibold text-ivory">Choose a new password</h1>
      {token && email ? (
        <>
          <p className="mb-6 mt-1 text-sm text-muted">For {email}. All existing sessions will be signed out.</p>
          <ResetPasswordForm token={token} email={email} />
        </>
      ) : (
        <p className="mt-2 text-sm text-muted">
          This link is incomplete. <Link href="/admin/forgot-password" className="text-amber underline underline-offset-2">Request a new one</Link>.
        </p>
      )}
    </>
  );
}
