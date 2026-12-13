const patterns = [
  // Product keys, segmented license keys, and common credential formats.
  /\bME\s*[-‐‑‒–—−]\s*(?:[a-z\d_]{4,}|[a-z\d]{2,}(?:[-‐‑‒–—−][a-z\d]{2,}){2,})\b/i,
  /\b(?=[A-Z\d-]*\d)[A-Z\d]{4,}(?:-[A-Z\d]{4,}){2,}\b/,
  /\b[A-Z\d]{4,}(?:-[A-Z\d]{4,}){3,}\b/,
  /\b(?:gh[pousr]_|github_pat_|sk[-_](?:live_|test_)?|xox[baprs]-)[a-z\d_-]{12,}\b/i,
  /\beyJ[a-z\d_-]+\.[a-z\d_-]+\.[a-z\d_-]+\b/i,
  /\b[a-f\d]{24,}\b/i,
  /\b(?=[a-z\d_+-]*[a-z])(?=[a-z\d_+-]*\d)[a-z\d_+-]{28,}\b/i,
  /(?<![\w+-])(?=[A-Z_+-]*_)[A-Z_+-]{28,}(?![\w+-])/,
  /\b(?=[A-Za-z_+-]*[A-Z])(?=[A-Za-z_+-]*[a-z])[A-Za-z_+-]{40,}\b/,
  /[\p{L}\p{N}.!#$%&'*+/=?^_{|}~-]+@(?:[\p{L}\p{N}-]+\.)+[\p{L}]{2,}/u,
  /(?<![\w.@])@[a-z\d_][a-z\d_.-]{1,}/i,
  /(?<!\d)(?:\+\d(?:[ ().\-‐‑‒–—−]*\d){7,14}|0\d{9,10}|(?:\(0\d{1,4}\)[ .\-‐‑‒–—−]?|0\d{1,4}[ .\-‐‑‒–—−])\d{1,4}[ .\-‐‑‒–—−]\d{4}|(?:\(\d{3}\)[ -]?|\d{3}[- .])\d{3}[- .]\d{4})(?!\d)/,
  /(?:注文(?:番号|ID|No\.?)|購入(?:番号|ID)|取引(?:番号|ID)|オーダー(?:番号|ID)|\border[\s_-]*(?:id|no\.?|number|#))\s*[:=#＃]?\s*(?=[a-z\d_-]*\d)[a-z\d_-]{4,}/i,
  /\b(?:order[-_]\d[\da-z_-]{5,}|\d{3}-\d{7}-\d{7})\b/i,
  /(?:\b[a-z]:[\\/]|\\\\[^\\/\s]+\\[^\\/\s]+|\bfile:\/\/|\/(?:Users|home|Volumes|private|tmp|etc|root)\/|\/var\/folders\/|\/mnt\/[a-z]\/)/i
]

export function containsPrivateData(value) {
  let normalized = value.normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/gu, '')
  while (true) {
    if (patterns.some(pattern => pattern.test(normalized))) return true
    const decoded = normalized.replace(/(?:%[\da-f]{2})+/gi, part => {
      try {
        return decodeURIComponent(part)
      } catch {
        return part
      }
    }).normalize('NFKC')
    if (decoded === normalized) return false
    normalized = decoded
  }
}
