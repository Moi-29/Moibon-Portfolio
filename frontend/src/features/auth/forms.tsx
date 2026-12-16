
import * as React from "react";
import { Link } from "@/lib/router";
import { useRouter } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { Field, Input, fieldAria } from "@/components/ui/field";
import { loginAction, requestPasswordResetAction, resetPasswordAction } from "@/api/auth";

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-sm border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
      {message}
    </p>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const res = await loginAction({ email: String(fd.get("email")), password: String(fd.get("password")), next });
          if (!res.ok) setError(res.error.message);
        });
      }}
    >
      <FormError message={error} />
      <Field label="Email" htmlFor="email">
        <Input {...fieldAria("email")} name="email" type="email" autoComplete="username" required autoFocus />
      </Field>
      <Field label="Password" htmlFor="password">
        <Input {...fieldAria("password")} name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" variant="primary" loading={pending} className="mt-2">
        Sign in
      </Button>
      <Link href="/admin/forgot-password" className="text-center text-xs text-muted hover:text-ivory">
        Forgot password?
      </Link>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, setState] = React.useState<{ error?: string; message?: string }>({});
  const [pending, start] = React.useTransition();
  if (state.message)
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="text-sm text-silver">{state.message}</p>
        <Link href="/admin/login" className="text-sm text-amber underline underline-offset-2">Back to sign in</Link>
      </div>
    );
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const email = String(new FormData(e.currentTarget).get("email"));
        start(async () => {
          const res = await requestPasswordResetAction({ email });
          setState(res.ok ? { message: res.data.message } : { error: res.error.message });
        });
      }}
    >
      <FormError message={state.error ?? null} />
      <Field label="Email" htmlFor="email">
        <Input {...fieldAria("email")} name="email" type="email" autoComplete="username" required autoFocus />
      </Field>
      <Button type="submit" variant="primary" loading={pending}>Send reset link</Button>
      <Link href="/admin/login" className="text-center text-xs text-muted hover:text-ivory">Back to sign in</Link>
    </form>
  );
}

export function ResetPasswordForm({ token, email }: { token: string; email: string }) {
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const password = String(fd.get("password"));
        if (password !== String(fd.get("confirm"))) return setError("Passwords do not match.");
        setError(null);
        start(async () => {
          const res = await resetPasswordAction({ token, email, password });
          if (res.ok) router.push("/admin/login?reset=1");
          else setError(res.error.message);
        });
      }}
    >
      <FormError message={error} />
      <Field label="New password" htmlFor="password" hint="At least 12 characters, mixing letters with numbers or symbols.">
        <Input {...fieldAria("password", undefined, "x")} name="password" type="password" autoComplete="new-password" required minLength={12} />
      </Field>
      <Field label="Confirm password" htmlFor="confirm">
        <Input {...fieldAria("confirm")} name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" variant="primary" loading={pending}>Update password</Button>
    </form>
  );
}
