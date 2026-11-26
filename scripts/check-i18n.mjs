// Verifies every translation key used in src/ exists in both locales, and that en/bn have identical key sets.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const LOCALES = ["en", "bn"];
const NAMESPACES = ["common", "auth", "finance", "reports", "ai", "settings", "legal", "landing", "notes", "todos"];

const load = (lng, ns) => JSON.parse(readFileSync(join(ROOT, "src/i18n/locales", lng, `${ns}.json`), "utf8"));
const flat = (obj, prefix = "") =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? flat(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );

const resources = Object.fromEntries(LOCALES.map((l) => [l, Object.fromEntries(NAMESPACES.map((n) => [n, new Set(flat(load(l, n)))]))]));
// plural suffixes: key_one / key_other are stored, code uses base key
const has = (lng, ns, key) => {
  const set = resources[lng][ns];
  return set.has(key) || set.has(`${key}_one`) || set.has(`${key}_other`) || [...set].some((k) => k.startsWith(`${key}.`));
};

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|mjs)$/.test(f) ? [p] : [];
  });

let problems = 0;
const report = (msg) => {
  problems++;
  console.log(msg);
};

// 1. en and bn must have the same keys
for (const ns of NAMESPACES) {
  const [en, bn] = LOCALES.map((l) => resources[l][ns]);
  for (const k of en) if (!bn.has(k)) report(`[bn missing] ${ns}:${k}`);
  for (const k of bn) if (!en.has(k)) report(`[en missing] ${ns}:${k}`);
}

// 2. every static key used in code must exist
for (const file of walk(join(ROOT, "src")).filter((f) => !f.includes("/i18n/locales/"))) {
  const src = readFileSync(file, "utf8");
  const bindings = {}; // variable name -> namespaces it is bound to (a file may bind `t` twice)
  const bind = (name, ns) => (bindings[name] ??= new Set()).add(ns);
  for (const m of src.matchAll(/const\s*\{([^}]*)\}\s*=\s*(?:await\s+)?(?:useT|getT)\(\s*"(\w+)"/g)) {
    for (const part of m[1].split(",").map((s) => s.trim())) {
      if (part === "t") bind("t", m[2]);
      const alias = part.match(/^t:\s*(\w+)$/);
      if (alias) bind(alias[1], m[2]);
    }
  }
  for (const [name, nsSet] of Object.entries(bindings)) {
    // "ns:key" names its namespace explicitly; otherwise the key may live in any namespace the variable is bound to
    const missingIn = (l, key) => {
      const explicit = key.match(/^(\w+):(.+)$/);
      return explicit ? !has(l, explicit[1], explicit[2]) : ![...nsSet].some((ns) => has(l, ns, key));
    };
    const label = [...nsSet].join("|");
    const re = new RegExp(`\\b${name}\\(\\s*(["\`])([^"\`$]+?)\\1`, "g");
    for (const m of src.matchAll(re)) {
      for (const l of LOCALES) if (missingIn(l, m[2])) report(`[${l}] ${file.replace(ROOT, "")}: ${label}:${m[2]}`);
    }
    // dynamic keys: t(`prefix.${x}`) -> prefix object must exist
    const dyn = new RegExp(`\\b${name}\\(\\s*\`([^\`$]*?)\\$\\{`, "g");
    for (const m of src.matchAll(dyn)) {
      const prefix = m[1].replace(/\.$/, "");
      if (prefix) for (const l of LOCALES) if (missingIn(l, prefix)) report(`[${l}] ${file.replace(ROOT, "")}: dynamic ${label}:${prefix}.*`);
    }
  }
  // validation messages declared in zod schemas are rendered by <Field> in the finance namespace
  for (const m of src.matchAll(/"(validation\.\w+)"/g)) {
    for (const l of LOCALES) if (!has(l, "finance", m[1])) report(`[${l}] ${file.replace(ROOT, "")}: finance:${m[1]}`);
  }
}

console.log(problems ? `\n${problems} i18n problem(s)` : "i18n OK");
process.exit(problems ? 1 : 0);
