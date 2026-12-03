/**
 * 阅读时长估算
 * ---------------------------------------------------------------------------
 * 口径统一成"正文字符数 / 400"，中文为主的内容按每分钟 400 字符算。
 *
 * 为什么要有这个文件：之前首页卡片拿摘要长度除以 100、文章页拿正文按空格
 * 切词再除以 200，两边根本不是一套算法，同一篇文章在列表和详情里显示的
 * 分钟数对不上，页面上还都写着 min。
 *
 * 字符数在构建时算好写进 nav.json 的 wordCount（见 package/vite-plugin-gen-nav.ts），
 * 前端直接用，不用为了算个阅读时间再把全文读一遍。
 */

const CHARS_PER_MINUTE = 400

/** 估算阅读分钟数，至少 1 分钟 */
export function estimateReadingMinutes(wordCount: number): number {
  if (!Number.isFinite(wordCount) || wordCount <= 0) return 1
  return Math.max(1, Math.ceil(wordCount / CHARS_PER_MINUTE))
}

/** 统计正文字符数：去掉所有空白，中文按字算，英文按字母算 */
export function countContentChars(text: string): number {
  return (text || '').replace(/\s+/g, '').length
}
