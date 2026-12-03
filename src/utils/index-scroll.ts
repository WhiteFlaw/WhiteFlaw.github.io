/**
 * 首页列表的滚动位置记忆
 * ---------------------------------------------------------------------------
 * 首页是文章列表，滚到一半点进文章、再退回来，应该停在原地。
 *
 * 为什么不交给浏览器的 scrollRestoration：SPA 里组件是重建的，导航回来那一刻
 * 列表还没渲染完、页面高度不够，浏览器那次恢复会落在半路甚至直接归零。
 * 所以这里自己记 —— 离开时存滚动位置和已加载页数，等列表渲染完再恢复。
 *
 * 用 sessionStorage 而不是 localStorage：只在当前标签页这次浏览里有效，
 * 关掉就没了，不会让下次打开首页莫名跳回旧位置。
 */

const SCROLL_KEY = 'wf_index_scroll'
const PAGE_KEY = 'wf_index_page'

/** 离开首页时调用，记下当前位置和已加载页数 */
export function saveIndexScroll(scrollY: number, loadedPages: number): void {
  try {
    sessionStorage.setItem(SCROLL_KEY, String(Math.round(scrollY)))
    sessionStorage.setItem(PAGE_KEY, String(loadedPages))
  } catch {
    // 隐私模式下 sessionStorage 可能不可写，存不了就退回顶部，不影响使用
  }
}

/** 进入首页时读取上次加载到第几页，没记录就是第 1 页 */
export function readIndexPage(): number {
  try {
    const n = Number(sessionStorage.getItem(PAGE_KEY) || 1)
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 1
  } catch {
    return 1
  }
}

/** 列表渲染完成后读取要恢复的滚动位置，取完顺手作废记录 */
export function takeIndexScrollY(): number {
  try {
    const y = Number(sessionStorage.getItem(SCROLL_KEY) || 0)
    clearIndexScroll()
    return Number.isFinite(y) && y > 0 ? y : 0
  } catch {
    return 0
  }
}

/** 清掉记录。整页刷新时也用它作废上一次的位置 */
export function clearIndexScroll(): void {
  try {
    sessionStorage.removeItem(SCROLL_KEY)
    sessionStorage.removeItem(PAGE_KEY)
  } catch {
    // 忽略
  }
}
