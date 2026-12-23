/** Looks for keys and passwords. It would rather stop once too often than let one through (SPEC 13). */
const KNOWN = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(sk|rk|pk)[-_](ant|live|test|proj)?[-_]?[A-Za-z0-9_-]{16,}/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_\w{20,}/,
  /\b(AKIA|ASIA)[A-Z0-9]{16}\b/,
  /\bAIza[\w-]{30,}/,
  /\bxox[abprs]-[\w-]{10,}/,
  /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{5,}/,
  /\b\w+:\/\/[^\s/:@'"]+:[^\s/@'"]+@/,
  /\b(pass(word|wd|phrase)?|secret|api[_-]?key|token|auth|credential|private[_-]?key|access[_-]?key|client[_-]?secret)\w*['"]?\s*[:=]\s*['"`][^'"`\s]{6,}['"`]/i,
  /\bBearer\s+[\w.~+/-]{16,}/i,
];
const mixed = (s: string) => {
  const n: Record<string, number> = {};
  for (const c of s) n[c] = (n[c] ?? 0) + 1;
  return -Object.values(n).reduce((a, v) => a + (v / s.length) * Math.log2(v / s.length), 0);
};
export function secretIn(text: string): boolean {
  return (
    KNOWN.some((r) => r.test(text)) ||
    (text.match(/['"`][A-Za-z0-9+/_=-]{28,}['"`]/g) ?? []).some(
      (s) => /\d/.test(s) && /[A-Za-z]/.test(s) && mixed(s.slice(1, -1)) > 3.9,
    )
  );
}
