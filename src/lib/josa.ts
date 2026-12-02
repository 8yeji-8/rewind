/** 받침이 있으면 a, 없으면 b (예: 이/가, 을/를) */
export function josa(word: string, a: string, b: string) {
  const ch = word.trim().slice(-1);
  const code = ch.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return `${word}${b}`;
  return `${word}${(code - 0xac00) % 28 ? a : b}`;
}
