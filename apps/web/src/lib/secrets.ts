/** Tries to spot keys and passwords. It would rather stop once too often than let one through, but it can't know them all (SPEC 13). */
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
  // A name with one of these words anywhere in it, such as DB_PASSWORD, dbPassword or my_api_key, given some text.
  /(pass(word|wd|phrase|code)|secret|api[_-]?key|token|credential|private[_-]?key|access[_-]?key)\w*['"]?\]?\s*(?::\s*\w+\s*)?[:=]\s*[fbru]?['"`][^'"`\s]{4,}['"`]/i,
  /\b(pass|pwd|auth)\w*['"]?\s*[:=]\s*['"`][^'"`\s]{4,}['"`]/i,
  // The same in a settings file, where text has no quotes around it.
  /^\s*(export\s+|-\s*)?\w*(PASSWORD|PASSWD|SECRET|API_?KEY|TOKEN|PRIVATE_KEY|ACCESS_KEY)\w*\s*[:=]\s*(?!\s|\$|<|process\.|os\.|null\b|None\b|true\b|false\b|\w+[(.[])[^\s'"`;,]{4,}\s*$/im,
  // login("bob", "hunter22")
  /\b(login|log_in|signin|sign_in|authenticate|connect|auth|basic_auth|HTTPBasicAuth)\s*\(\s*(['"`])[^'"`]+\2\s*,\s*(['"`])[^'"`]{4,}\3/i,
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
