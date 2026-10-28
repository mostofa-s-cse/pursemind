"use client";

/** Last resort when the root layout itself fails. Must render its own <html>; no providers are available here. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", minHeight: "100dvh", placeItems: "center", margin: 0, padding: 20 }}>
        <div style={{ maxWidth: 420, textAlign: "center" }}>
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>Something went wrong / কিছু একটা সমস্যা হয়েছে</h1>
          <p style={{ color: "#666", fontSize: 14, margin: "0 0 16px" }}>Please try again. If it keeps happening, sign in again.</p>
          <button onClick={reset} style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #ccc", cursor: "pointer" }}>
            Try again / আবার চেষ্টা করুন
          </button>
        </div>
      </body>
    </html>
  );
}
