/** Structured one-line JSON logs: easy to ship to any log platform and to grep locally. Never log tokens or payload bodies. */
type Fields = Record<string, string | number | boolean | null | undefined>;

export function log(level: "info" | "warn" | "error", msg: string, fields: Fields = {}) {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, msg, ...fields });
  (level === "error" ? console.error : console.log)(line);
}
