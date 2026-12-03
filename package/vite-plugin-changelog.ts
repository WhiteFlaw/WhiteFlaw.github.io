/**
 * 更新日志生成插件
 * ---------------------------------------------------------------------------
 * 问题：首页的「更新日志」原先在浏览器里直接请求 GitHub API。
 *       未认证的 API 每小时只有 60 次额度（按 IP 算），
 *       反复刷新就会 403，模块整块消失 —— 这个反复出现。
 *
 * 方案：构建时拉一次，写成 public/<CHANGELOG_CONFIG.file>（默认 generated/changelog.json）。
 *       前端只读这个静态文件，永远不会限流。
 *
 * 代价：更新日志随部署刷新，不是实时。对「更新日志」这种内容够了。
 *
 * 关于额度：GitHub Actions 里如果传了 GITHUB_TOKEN，额度是 5000/小时；
 *          没有 token 就是 60/小时。构建一天也跑不了几次，通常都够。
 */

import fs from 'node:fs'
import path from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'

interface ChangelogItem {
  date: string
  text: string
  url: string
  author: string
  avatar: string
}

/** 拉取提交并整理成前端要的形状 */
async function fetchCommits(repo: string, limit: number): Promise<ChangelogItem[]> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  }
  // CI 里可以拿到 token，用来提高额度；本地通常没有，走匿名也够
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(`https://api.github.com/repos/${repo}/commits?per_page=${limit}`, { headers })
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} ${res.statusText}`)
  }

  const data = await res.json()
  if (!Array.isArray(data)) throw new Error('返回格式不是数组')

  return data
    .map((c: any) => ({
      date: String(c?.commit?.author?.date ?? c?.commit?.committer?.date ?? '').slice(0, 10),
      // 合并提交的信息常有换行，只取第一行
      text: String(c?.commit?.message ?? '').split('\n')[0] ?? '',
      url: String(c?.html_url ?? ''),
      // author 为 null 说明提交邮箱没关联 GitHub 账号，退回提交里的姓名
      author: String(c?.author?.login ?? c?.commit?.author?.name ?? ''),
      avatar: String(c?.author?.avatar_url ?? ''),
    }))
    .filter((c) => c.text && !/^Merge\s+(pull request|branch|remote-tracking)/i.test(c.text))
    .slice(0, limit)
}

export default function changelogPlugin(options: { repo: string; limit?: number; file?: string }): Plugin {
  const { repo, limit = 12, file = 'generated/changelog.json' } = options
  let config: ResolvedConfig
  let done = false

  return {
    name: 'wf-changelog',
    // 不限制 apply：dev 也要生成 changelog.json，否则本地跑起来
    // 移动端和侧栏的「更新日志」永远是空的，改这块等于看不见效果。

    configResolved(resolved) {
      config = resolved
    },

    async buildStart() {
      // public/ 会被整体复制到 dist，所以必须在复制之前写好文件。
      // 同一个构建里 buildStart 可能被触发多次，用 done 去重。
      if (done) return
      done = true

      // 路径和前端读的是同一个常量（src/constants 里的 CHANGELOG_CONFIG.file）
      const outFile = path.resolve(config.root, 'public', file)
      const outDir = path.dirname(outFile)

      try {
        const items = await fetchCommits(repo, limit)
        fs.mkdirSync(outDir, { recursive: true })
        fs.writeFileSync(outFile, JSON.stringify(items, null, 2), 'utf8')
        console.log(`✓ 更新日志已生成：${items.length} 条 → public/${file}`)
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        // 拉不到不要让构建失败 —— 保留上一次的文件（如果有），
        // 首页会少一块内容，但不至于整个站点发不出去。
        if (fs.existsSync(outFile)) {
          console.warn(`⚠ 更新日志拉取失败（${msg}），沿用上次的文件`)
        } else {
          console.warn(`⚠ 更新日志拉取失败（${msg}），本次不生成`)
          fs.mkdirSync(outDir, { recursive: true })
          fs.writeFileSync(outFile, '[]', 'utf8')
        }
      }
    },
  }
}
