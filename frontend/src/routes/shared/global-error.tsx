
/** Last-resort boundary (app shell failed). Inline styles only: global CSS may not have loaded. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div style={{ position: "fixed", inset: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#090A0D", color: "#F0EEE8", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ maxWidth: 480, padding: 24 }}>
          <p style={{ fontFamily: "monospace", fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", color: "#92949B" }}>Signal lost</p>
          <h1 style={{ fontWeight: 400, fontSize: 32 }}>Something went wrong.</h1>
          <button onClick={reset} style={{ marginTop: 16, padding: "10px 18px", borderRadius: 999, border: "1px solid rgba(240,238,232,.2)", background: "transparent", color: "inherit", cursor: "pointer" }}>
            Try again
          </button>
        </div>
    </div>
  );
}
