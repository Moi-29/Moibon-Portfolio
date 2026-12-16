
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Check, Loader2 } from "lucide-react";
import { sendContactMessage } from "@/api/contact";
import { contactSchema } from "@/lib/validation/contact";
import { cn } from "@/lib/utils";

type Errors = Partial<Record<"name" | "email" | "subject" | "message", string>>;
type State = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string };

const FIELDS = [
  { name: "name", label: "Your name", type: "text", autoComplete: "name", span: "md:col-span-1" },
  { name: "email", label: "Email", type: "email", autoComplete: "email", span: "md:col-span-1" },
  { name: "subject", label: "Subject", type: "text", autoComplete: "off", span: "md:col-span-2" },
] as const;

/** Transmission console: real validation, real submission, honest states. */
export function UplinkForm() {
  const [startedAt] = React.useState(() => Date.now());
  const [state, setState] = React.useState<State>({ kind: "idle" });
  const [errors, setErrors] = React.useState<Errors>({});
  const formRef = React.useRef<HTMLFormElement>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input = {
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      subject: String(fd.get("subject") ?? ""),
      message: String(fd.get("message") ?? ""),
      website: String(fd.get("website") ?? ""),
      startedAt,
    };
    const local = contactSchema.safeParse(input);
    if (!local.success) {
      const fe = local.error.flatten().fieldErrors;
      setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v?.[0]])) as Errors);
      const first = Object.keys(fe)[0];
      if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setErrors({});
    setState({ kind: "sending" });
    try {
      const res = await sendContactMessage(input);
      if (res.ok) {
        setState({ kind: "sent" });
        formRef.current?.reset();
      } else {
        if (res.error.fieldErrors) setErrors(Object.fromEntries(Object.entries(res.error.fieldErrors).map(([k, v]) => [k, v?.[0]])) as Errors);
        setState({ kind: "error", message: res.error.message });
      }
    } catch {
      setState({ kind: "error", message: "Network error — your message was not sent. Check your connection and try again." });
    }
  }

  return (
    <div className="relative">
      <AnimatePresence mode="wait" initial={false}>
        {state.kind === "sent" ? (
          <motion.div key="sent" role="status" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-col items-start gap-6 border-y border-line py-16">
            <span className="grid size-12 place-items-center rounded-full border border-success/50 text-success">
              <Check className="size-5" />
            </span>
            <p className="display text-headline text-ivory">Transmission received.</p>
            <p className="max-w-lg text-muted">Your message has been received and stored. Replies are sent to the email address you provided.</p>
            <button type="button" onClick={() => setState({ kind: "idle" })} className="text-sm text-silver underline underline-offset-4 hover:text-ivory">
              Send another message
            </button>
          </motion.div>
        ) : (
          <motion.form key="form" ref={formRef} onSubmit={onSubmit} noValidate initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-x-8 gap-y-10 md:grid-cols-2" aria-describedby={state.kind === "error" ? "uplink-error" : undefined}>
            {FIELDS.map((f) => (
              <div key={f.name} className={cn("group relative flex flex-col", f.span)}>
                <label htmlFor={`uplink-${f.name}`} className="meta mb-3 group-focus-within:!text-amber">
                  {f.label}
                </label>
                <input
                  id={`uplink-${f.name}`}
                  name={f.name}
                  type={f.type}
                  autoComplete={f.autoComplete}
                  required
                  aria-invalid={Boolean(errors[f.name]) || undefined}
                  aria-describedby={errors[f.name] ? `uplink-${f.name}-error` : undefined}
                  className="border-b border-line-strong bg-transparent pb-3 text-xl text-ivory outline-none transition-colors placeholder:text-muted/50 focus:border-amber aria-[invalid=true]:border-danger"
                />
                {errors[f.name] && (
                  <p id={`uplink-${f.name}-error`} className="mt-2 text-sm text-danger">
                    {errors[f.name]}
                  </p>
                )}
              </div>
            ))}
            <div className="group flex flex-col md:col-span-2">
              <label htmlFor="uplink-message" className="meta mb-3 group-focus-within:!text-amber">
                Message
              </label>
              <textarea
                id="uplink-message"
                name="message"
                rows={6}
                required
                aria-invalid={Boolean(errors.message) || undefined}
                aria-describedby={errors.message ? "uplink-message-error" : undefined}
                className="resize-y border-b border-line-strong bg-transparent pb-3 text-lg leading-relaxed text-ivory outline-none transition-colors focus:border-amber aria-[invalid=true]:border-danger"
              />
              {errors.message && (
                <p id="uplink-message-error" className="mt-2 text-sm text-danger">
                  {errors.message}
                </p>
              )}
            </div>
            {/* Honeypot: hidden from people and assistive tech, attractive to bots. */}
            <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="uplink-website">Website</label>
              <input id="uplink-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
            </div>
            <div className="flex flex-col gap-4 md:col-span-2 md:flex-row md:items-center md:justify-between">
              <p id="uplink-error" role={state.kind === "error" ? "alert" : undefined} className={cn("text-sm", state.kind === "error" ? "text-danger" : "text-muted")}>
                {state.kind === "error" ? state.message : "Messages are stored securely and never shared."}
              </p>
              <button
                type="submit"
                disabled={state.kind === "sending"}
                className="group inline-flex h-14 items-center justify-center gap-3 rounded-full bg-amber px-8 text-[15px] font-medium text-obsidian transition-colors hover:bg-amber-soft disabled:opacity-60"
                data-cursor="Send"
              >
                {state.kind === "sending" ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Transmitting…
                  </>
                ) : (
                  <>
                    Transmit message <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
