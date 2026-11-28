/**
 * HTML 数据注入插件
 * ---------------------------------------------------------------------------
 * 替代 vite-plugin-html 的 EJS 模板。
 *
 * 为什么不用 EJS：index.html 里混着 `<% %>` 读起来像乱码，而且一旦写成
 * `<% - item %>`（多了个空格）EJS 会当成 JS 表达式 -item 静默不输出，
 * 排查起来非常费劲 —— 这个问题已经真实发生过一次，导致线上白屏。
 *
 * 现在 index.html 里只有两种东西：
 *   1. API 形式：`@WF_XXX@`，简单字符串替换
 *   2. 块形式：`<!-- @WF_XXX_START@ --> ... <!-- @WF_XXX_END@ -->`，
 *      生产环境保留内容并去掉标记，开发环境整块删掉
 *
 * 占位符故意用 @ 包起来，肉眼一眼能看出「这里会被构建替换」。
 */

export interface HtmlData {
  /** 生产构建为 true */
  isProd: boolean
  /** nav.json 的文件名 */
  navName: string
  /** tree.json 的文件名 */
  treeName: string
  /** CDN 前缀变量定义，如 'const cdn_th="..."' */
  globalCdn: string[]
  /** 主依赖列表（元素是模板字符串字面量） */
  mainJs: string[]
  /** 其余依赖列表 */
  js: string[]
  /** 样式列表 */
  css: string[]
}

/** 把数组转成 `[ `...`, `...` ]` 的 JS 源码 */
function toArraySource(items: string[]): string {
  return items.map((item) => `\`${item}\``).join(',')
}

/** 生成 CDN 配置那段 JS */
function buildCdnScript(data: HtmlData): string {
  const lines = [
    ...data.globalCdn,
    `const mainJs = [${toArraySource(data.mainJs)}];`,
    `const cssResources = [${toArraySource(data.css)}];`,
    `const jsResources = [${toArraySource(data.js)}];`,
  ]
  return lines.join('\n')
}

/**
 * 替换块记号：生产保留内容（去掉标记），开发整块删除。
 */
function applyBlocks(html: string, data: HtmlData): string {
  return html.replace(
    /<!--\s*@WF_(\w+)_START@\s*-->([\s\S]*?)<!--\s*@WF_\1_END@\s*-->/g,
    (_match, _name: string, body: string) => {
      // 目前只有 PROD 和 CDN 两种块，开发环境都该删掉
      if (data.isProd) return body
      return ''
    }
  )
}

export default function htmlDataPlugin(data: HtmlData) {
  return {
    name: 'wf-html-data',
    transformIndexHtml: {
      order: 'pre' as const,
      handler(html: string): string {
        // 1. 先处理块记号（生产保留 / 开发删除）
        html = applyBlocks(html, data)

        // 2. 再替换单值占位符
        html = html
          .replace(/@WF_NAV_NAME@/g, data.navName)
          .replace(/@WF_TREE_NAME@/g, data.treeName)
          .replace(/@WF_CDN_CONFIG@/g, buildCdnScript(data))

        // 3. 兜底检查：如果还有没被替换的占位符，直接让构建失败，
        //    免得又像上次那样静默产出白屏页面
        const leftover = html.match(/@WF_[A-Z_]+@/g)
        if (leftover) {
          throw new Error(
            `[wf-html-data] index.html 里有未替换的占位符: ${leftover.join(', ')}`
          )
        }

        return html
      },
    },
  }
}
