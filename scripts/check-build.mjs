/**
 * 构建产物检查
 * ---------------------------------------------------------------------------
 * 用途：在 push 之前，用几十毫秒把这些「构建成功但页面跑不起来」的问题抓出来。
 *
 * 覆盖的三类事故：
 *   1. 占位符没替换干净       → 页面里残留 @WF_XXX@
 *   2. 内联脚本语法错误       → new Function 编译失败
 *   3. 用了未声明的变量       → ${cdn_th} 但 const cdn_th 没生成
 *
 * 第 3 类是今天线上白屏的直接原因：构建 exit 0，HTML 也正常生成，
 * 只是运行时 ReferenceError，光看构建日志完全发现不了。
 *
 * 用法：node scripts/check-build.mjs
 */

import { readFileSync } from 'node:fs'

const HTML = 'dist/index.html'
const html = readFileSync(HTML, 'utf8')

const problems = []
const fail = (title, detail) => problems.push({ title, detail })

/* ---------- 1. 占位符残留 ---------- */
const leftover = html.match(/@WF_[A-Z_]+@/g)
if (leftover) {
  fail('占位符未替换', [...new Set(leftover)].join(', '))
}

/* ---------- 2. EJS 残留 ---------- */
if (/<%/.test(html)) {
  fail('EJS 语法残留', 'index.html 里还有 <% %>')
}

/* ---------- 3. 提取内联脚本 ---------- */
// 只取「内联 + 是 JS」的 script。
// 必须排除 type="application/ld+json"（里面的 JSON 不是 JS，
// 拿去 new Function 会误报语法错误）和带 src 的外部脚本。
const inlineScripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)]
  .filter(([, attrs]) => {
    if (/\bsrc\s*=/.test(attrs)) return false
    const t = attrs.match(/type\s*=\s*["']([^"']+)["']/)
    if (!t) return true
    return /^(module|text\/javascript|application\/javascript)$/i.test(t[1])
  })
  .map((m) => m[2])

/* ---------- 4. 语法检查 ---------- */
inlineScripts.forEach((code, i) => {
  if (!code.trim()) return
  try {
    // 只编译不执行，能发现语法错误
    new Function(code)
  } catch (e) {
    fail(`内联脚本 #${i + 1} 语法错误`, e.message)
  }
})

/* ---------- 5. 变量声明 vs 引用 ---------- */
const allCode = inlineScripts.join('\n')

const declared = new Set(
  [...allCode.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1])
)

// 模板字符串里 ${xxx} 引用的变量
const referenced = new Set(
  [...allCode.matchAll(/\$\{\s*([A-Za-z_$][\w$]*)\s*\}/g)].map((m) => m[1])
)

// 排除浏览器全局
const GLOBALS = new Set(['window', 'document', 'location', 'navigator', 'console', 'process'])
const missing = [...referenced].filter((v) => !declared.has(v) && !GLOBALS.has(v))
if (missing.length) {
  fail('引用了未声明的变量', missing.join(', '))
}

/* ---------- 6. 关键注入项 ---------- */
const mustHave = [
  ['wfJsResources', /wfJsResources\s*=/],
  ['入口模块路径', /\/static\/js\/index-[\w-]+\.js/],
  ['nav 文件名', /nav_[\w]+\.json/],
  ['CDN 前缀变量', /const cdn_\w+\s*=/],
]
for (const [name, re] of mustHave) {
  if (!re.test(html)) fail(`缺少 ${name}`, '')
}

/* ---------- 输出 ---------- */
if (problems.length === 0) {
  console.log('✓ 构建产物检查通过')
  console.log(`  内联脚本 ${inlineScripts.length} 段，声明变量 ${declared.size} 个`)
  process.exit(0)
}

console.error(`✗ 发现 ${problems.length} 个问题：\n`)
for (const p of problems) {
  console.error(`  · ${p.title}${p.detail ? '：' + p.detail : ''}`)
}
process.exit(1)
