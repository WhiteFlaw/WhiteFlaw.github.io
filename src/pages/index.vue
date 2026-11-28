<template>
  <div
      class="min-h-screen bg-transparent flex flex-col lg:pb-0" style="padding-bottom: calc(4rem + env(safe-area-inset-bottom, 0px));">
    <!-- Header -->
    <AppNavBar :show-back="false" :show-menu="true" @menu-click="toggleMobileMenu" />

    <!-- 移动端搜索栏 - sticky 定位确保滚动时可见 -->
    <div class="md:hidden px-4 pt-4 sticky top-[72px] z-30">
      <div class="relative">
        <input type="text" :placeholder="t('searchPlaceholder')" class="w-full py-3.5 px-5 rounded-xl shadow-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 transition-shadow duration-200 cursor-pointer" @click="openSearch" readonly>
        <IconCarbonSearch class="absolute right-4 top-1/2 -translate-y-1/2 w-6 h-6 text-gray-400 dark:text-gray-300" />
      </div>
    </div>

    <!-- 热门标签快速筛选 -->
    <div class="px-4 sm:px-6 lg:px-8 py-4 border-b border-gray-200 dark:border-gray-700">
      <div class="max-w-7xl mx-auto">
        <div class="flex items-center gap-3">
          <span class="text-sm font-medium text-gray-600 theme-title flex-shrink-0">{{ t('filterByTag') || '热门标签' }}:</span>
          <div class="flex gap-2 overflow-x-auto scrollbar-hide pb-1 -mb-1 flex-1" style="scrollbar-width: none; -ms-overflow-style: none;">
            <button
                v-for="tag in hotTags"
                :key="tag"
                @click="selectedTag = selectedTag === tag ? '' : tag"
                :class="[
                'flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors duration-200 whitespace-nowrap cursor-pointer',
                selectedTag === tag
                  ? 'bg-cyber-600 text-white shadow-sm'
                  : 'bg-white theme-text theme-panel border border-gray-300 dark:border-gray-600 hover:border-cyber-400'
              ]"
            >
              {{ tag }}
            </button>
          </div>
          <button @click="selectedTag = ''" v-if="selectedTag" class="flex-shrink-0 ml-2 text-sm text-gray-600 hover:text-gray-800 theme-text dark:hover:text-gray-200 transition-colors cursor-pointer">
            {{ t('clear') || '清除' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 主体布局：左侧目录 + 中间内容 + 右侧最新文章 -->
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-grow">
      <div class="flex flex-col lg:flex-row gap-8">
        <!-- 左侧目录树（移动端抽屉） -->
        <aside :class="[
          'lg:w-80 flex-shrink-0',
          'lg:sticky lg:top-16 lg:self-start',
          // 固定视口高度：与右侧栏一致，两边底部才能对齐
          'lg:h-[calc(100vh-7rem)]',
          'fixed inset-0 left-0 z-50 w-4/5 bg-white theme-panel shadow-2xl lg:relative lg:shadow-lg transform transition-transform duration-300 ease-out',
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        ]">
          <div class="h-full flex flex-col">
            <!-- 移动端头部 -->
            <div class="flex-shrink-0 flex justify-between items-center p-5 border-b border-gray-200 dark:border-gray-700 lg:hidden">
              <h2 class="text-lg font-bold flex items-center gap-2 theme-title">
                <IconCarbonBook class="w-5 h-5 text-cyber-500" />
                {{ t('articleDirectory') }}
              </h2>
              <button @click="toggleMobileMenu" class="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer">
                <IconCarbonClose class="w-5 h-5" />
              </button>
            </div>

            <!-- 目录标题（PC） -->
            <div class="hidden lg:block p-6 pb-4">
              <div class="flex justify-between items-center">
                <h2 class="text-lg font-bold flex items-center gap-2 theme-title">
                  <IconCarbonBook class="w-5 h-5 text-cyber-500" />
                  {{ t('articleDirectory') }}
                </h2>
              </div>
            </div>

            <!-- 目录树：滚动发生在卡片内部，滚动条不会贴到侧栏边缘 -->
            <div class="flex-1 min-h-0 px-6 pb-4">
              <div class="h-full bg-gray-50 theme-panel rounded-xl p-4">
                <div data-lenis-prevent class="h-full overflow-y-auto pr-2 toc-scrollbar">
                  <NavTree :tree="tree" />
                </div>
              </div>
            </div>

            <!-- 更新日志（PC）：独立一块，固定高度，内部滚动 -->
            <div v-if="changelog.length" class="hidden lg:block flex-shrink-0 px-6 pb-4 pt-5">

              <h3 class="text-lg font-bold mb-4 flex items-center gap-2 theme-title">
                <IconCarbonRecentlyViewed class="w-5 h-5 text-cyber-500" />
                                  更新日志
              </h3>
              <div class="bg-gray-50 theme-panel rounded-xl p-4">
                <ul data-lenis-prevent class="space-y-3 h-[240px] overflow-y-auto pr-2 toc-scrollbar">
                  <li v-for="(item, i) in changelog" :key="i" class="flex gap-2.5">
                    <img
                      v-if="item.avatar"
                      :src="item.avatar"
                      :alt="item.author"
                      class="w-6 h-6 rounded-full flex-shrink-0 mt-0.5 ring-1 ring-black/5 dark:ring-white/10"
                      loading="lazy"
                      decoding="async"
                    >
                    <div class="min-w-0 flex-1">
                      <div class="flex items-baseline gap-2">
                        <span class="text-[11px] text-gray-400 theme-text tabular-nums">{{ item.date }}</span>
                        <span v-if="item.author" class="text-[11px] text-cyber-600 dark:text-cyber-400 truncate">{{ item.author }}</span>
                      </div>
                      <a
                        :href="item.url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="block text-xs leading-relaxed text-gray-600 theme-text mt-0.5 hover:text-cyber-600 dark:hover:text-cyber-400 transition-colors line-clamp-2"
                        :title="item.text"
                      >{{ item.text }}</a>
                    </div>
                  </li>
                </ul>
              </div>
            </div>

            <!-- 移动端最新文章（在抽屉底部） -->
            <div data-lenis-prevent class="flex-shrink-0 lg:hidden p-6 border-t border-gray-200 dark:border-gray-700 max-h-[40vh] overflow-y-auto pr-2">
              <h3 class="text-lg font-bold mb-4 flex items-center gap-2 theme-title">
                <IconCarbonRecentlyViewed class="w-5 h-5 text-cyber-500" />
                {{ t('latestPosts') }}
              </h3>
              <div class="space-y-3">
                <router-link
                    v-for="(post, i) in latestPosts"
                    :key="post.path"
                    :to="post.path"
                    @click="toggleMobileMenu"
                    class="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors group cursor-pointer"
                >
                  <div class="w-8 h-8 rounded-full bg-cyber-600 flex items-center justify-center text-white text-xs font-bold">
                    {{ i + 1 }}
                  </div>
                  <div class="flex-1 min-w-0">
                    <h4 class="text-sm font-medium text-gray-900 theme-title truncate group-hover:text-cyber-600 dark:group-hover:text-cyber-400 transition-colors">{{ post.title }}</h4>
                    <p class="text-xs text-gray-500 theme-text mt-1 flex items-center">
                      <IconCarbonTime class="w-3 h-3 mr-1" />
                      {{ formatDate(post.date) }}
                    </p>
                  </div>
                </router-link>
              </div>
            </div>
          </div>
        </aside>

        <!-- 移动端遮罩层：使用 .self 修饰符确保只点击遮罩层本身才关闭 -->
        <div v-if="isMobileMenuOpen" class="fixed inset-0 bg-black/50 z-40 lg:hidden animate-fade-in" @click.self="toggleMobileMenu"></div>

        <!-- 主内容区（卡片网格） -->
        <main class="flex-1 min-w-0">
          <!-- 骨架屏 -->
          <div v-if="loading" class="grid gap-8 sm:grid-cols-1 xl:grid-cols-2 auto-rows-fr">
            <div v-for="i in 6" :key="i" class="bg-white dark:bg-gray-800 rounded-xl shadow-sm overflow-hidden animate-pulse border border-gray-100 dark:border-gray-700 flex flex-col">
              <div class="aspect-[2/1] bg-gray-200 dark:bg-gray-700 relative">
                <div class="absolute bottom-4 left-5 right-5">
                  <div class="h-6 bg-gray-300 dark:bg-gray-500 rounded w-3/4 mb-2"></div>
                  <div class="h-4 bg-gray-300 dark:bg-gray-500 rounded w-1/2"></div>
                </div>
              </div>
              <div class="p-6 space-y-3 flex-1 flex flex-col">
                <div class="space-y-2 flex-1">
                  <div class="h-3 bg-gray-200 dark:bg-gray-700 rounded"></div>
                  <div class="h-3 bg-gray-200 dark:bg-gray-700 rounded w-5/6"></div>
                  <div class="h-3 bg-gray-200 dark:bg-gray-700 rounded w-4/6"></div>
                </div>
                <div class="flex gap-2">
                  <div class="h-5 bg-gray-200 dark:bg-gray-700 rounded-full w-14"></div>
                  <div class="h-5 bg-gray-200 dark:bg-gray-700 rounded-full w-16"></div>
                </div>
                <div class="flex justify-between items-center mt-2">
                  <div class="h-3 bg-gray-200 dark:bg-gray-700 rounded w-20"></div>
                  <div class="h-6 bg-gray-200 dark:bg-gray-700 rounded-full w-24"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- 文章卡片 -->
          <div v-else class="grid gap-6 sm:grid-cols-1 md:grid-cols-1 xl:grid-cols-2 auto-rows-fr">
            <article
                v-for="(post, i) in displayedPosts"
                :key="post.path"
                class="group card-corner bg-white theme-panel rounded-xl shadow-sm  transition-shadow duration-300 overflow-hidden border border-gray-100 dark:border-gray-700/80 flex flex-col cursor-pointer"
                v-motion
                :initial="{ opacity: 0, y: 40 }"
                :enter="{ opacity: 1, y: 0, transition: { delay: i * 60, duration: 600 } }"
                @click.capture="openPostWithFlight(post, $event)"
                @contextmenu.prevent="showContextMenu($event, post)"
            >
              <router-link :to="post.path" class="flex flex-col h-full card-link">
                <!-- 封面图 -->
                <div class="relative aspect-[2/1] overflow-hidden bg-gray-100 dark:bg-gray-700">
                  <!-- 置顶标记 -->
                  <div v-if="post.sticky"
                    class="absolute top-3 left-3 z-10 bg-gradient-to-r from-rose-500 to-amber-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm"
                  >
                    <IconCarbonPinFilled class="w-3 h-3" />
                    {{t('top')}}
                  </div>
                  <img
                      v-if="post.cover"
                      :src="post.cover"
                      :alt="post.title"
                      class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      loading="lazy"
                      decoding="async"
                  >
                  <div v-else class="w-full h-full bg-cyber-600 flex items-center justify-center">
                    <div class="text-white/80 text-2xl font-bold">
                      {{ post.title?.substring(0, 2) || '博客' }}
                    </div>
                  </div>
                </div>

                <div class="p-4 flex flex-col flex-1">
                  <!-- 标题 -->
                  <h2 class="text-base font-bold text-gray-900 theme-title leading-snug line-clamp-2 group-hover:text-cyber-600 dark:group-hover:text-cyber-400 transition-colors">
                    {{ post.title }}
                  </h2>

                  <!-- 摘要 -->
                  <p class="text-sm text-gray-600 theme-text mt-1.5 leading-relaxed line-clamp-1">
                    {{ post.excerpt || t('noExcerpt') || '暂无摘要' }}
                  </p>

                  <!-- 标签 + 底部信息行 -->
                  <div class="flex items-center justify-between mt-auto pt-2.5 border-t border-gray-100 dark:border-gray-700/50">
                    <div class="flex items-center gap-3 min-w-0">
                      <!-- 标签 -->
                      <div class="flex gap-1.5 overflow-hidden" v-if="(post.tags || []).length > 0">
                        <span
                            v-for="tag in (post.tags || []).slice(0, 2)"
                            :key="tag"
                            class="text-[11px] px-2 py-0.5 rounded-md bg-gray-100 theme-panel text-gray-500 theme-text font-medium whitespace-nowrap"
                        >
                          {{ tag }}
                        </span>
                        <span v-if="(post.tags || []).length > 2" class="text-[11px] text-gray-400 theme-text self-center">
                          +{{ (post.tags || []).length - 2 }}
                        </span>
                      </div>
                      <!-- 日期 -->
                      <time class="text-xs text-gray-400 theme-text whitespace-nowrap flex items-center gap-1">
                        <IconCarbonTime class="w-3.5 h-3.5" />
                        {{ formatDate(post.date) }}
                      </time>
                      <span v-if="post.excerpt" class="text-xs text-gray-400 theme-text whitespace-nowrap flex items-center gap-1">
                        <IconCarbonBook class="w-3.5 h-3.5" />
                        {{ Math.max(1, Math.ceil((post.excerpt?.length || 0) / 100)) }}min
                      </span>
                    </div>
                    <!-- 阅读箭头 -->
                    <span class="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-gray-50 theme-panel text-gray-400 theme-text group-hover:bg-cyber-50 dark:group-hover:bg-cyber-900/20 group-hover:text-cyber-500 dark:group-hover:text-cyber-400 transition-all duration-300 group-hover:translate-x-0.5">
                      <IconCarbonArrowRight class="w-4 h-4" />
                    </span>
                  </div>
                </div>
              </router-link>
            </article>

            <!-- 加载更多按钮（无限滚动触发器） -->
            <div v-if="hasManualPagination && !loading" ref="loadMoreTrigger" class="col-span-full text-center py-12">
              <button @click="loadMore" class="px-8 py-3 rounded-full bg-cyber-600 text-white font-medium hover:bg-cyber-700 shadow-sm transition-colors duration-200 cursor-pointer">
                {{ t('loadMore') || '加载更多' }}
              </button>
            </div>

            <!-- 空状态 -->
            <div v-if="!loading && displayedPosts.length === 0" class="col-span-full text-center py-20 animate-fade-in">
              <IconCarbonFaceDizzy class="w-20 h-20 mx-auto text-gray-400" />
              <p class="mt-4 text-xl text-gray-600 theme-text">
                {{ selectedTag ? t('noArticlesWithTag', { tag: selectedTag }) : t('noArticles') }}
              </p>
            </div>
          </div>
        </main>

        <!-- 右侧栏（仅 ≥xl 显示）：最近浏览 + 最新文章，宽度与左侧栏一致 -->
        <aside class="hidden xl:block w-80 flex-shrink-0 h-[calc(100vh-7rem)] xl:sticky xl:top-16 xl:self-start">
          <div class="h-full flex flex-col bg-white theme-panel rounded-xl shadow-sm overflow-hidden">
            <!-- 最近浏览：组件内部已限高 240px -->
            <RecentArticles />


            <!-- 最新文章：同样限高 240px，与上面等高 -->
            <div class="flex-shrink-0 p-5 pt-4 flex flex-col">
              <h3 class="text-lg font-bold mb-4 flex items-center gap-2 theme-title">
                <IconCarbonRecentlyViewed class="w-5 h-5 text-cyber-500" />
                {{ t('latestPosts') }}
              </h3>
              <div class="bg-gray-50 theme-panel rounded-xl p-4">
              <div data-lenis-prevent class="space-y-2 h-[240px] overflow-y-auto pr-2 toc-scrollbar">
                <router-link
                    v-for="(post, i) in latestPosts"
                    :key="post.path"
                    :to="post.path"
                    class="flex items-start gap-3 p-2.5 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors group cursor-pointer"
                >
                  <div class="w-6 h-6 rounded-full bg-cyber-600 flex items-center justify-center text-white text-sm font-bold flex-shrink-0 mt-0.5">
                    <span>{{ i + 1 }}</span>
                  </div>
                  <div class="flex-1 min-w-0">
                    <h4
                        class="text-sm font-medium theme-title line-clamp-2 leading-tight group-hover:text-cyber-600 dark:group-hover:text-cyber-400 transition-colors"
                        :title="post.title">
                      {{ post.title }}
                    </h4>
                    <p class="text-xs text-gray-500 theme-text mt-1 flex items-center">
                      <IconCarbonTime class="w-3 h-3 mr-1" />
                      {{ formatDate(post.date) }}
                    </p>
                  </div>
                </router-link>
              </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
    <Transition name="slide-up-fade">
      <button
          v-if="showBackTop"
          @click="scrollToTop"
          class="fixed bottom-20 lg:bottom-8 right-8 scroll-top-btn"
      >
        <svg class="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
          <path d="M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z" />
        </svg>
      </button>
    </transition>
    <!-- 右键快捷菜单 -->
    <Teleport to="body">
      <div v-if="contextMenu.visible" class="fixed inset-0 z-[9999]" @click="closeContextMenu" @contextmenu.prevent="closeContextMenu">
        <div
            :style="{ left: contextMenu.x + 'px', top: contextMenu.y + 'px' }"
            class="absolute bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 py-2 min-w-[180px] overflow-hidden animate-fade-in"
            @click.stop
        >
          <button @click="openInNewTab" class="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
            <svg class="w-4 h-4 text-gray-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
            新标签页打开
          </button>
          <button @click="copyContextLink" class="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
            <svg class="w-4 h-4 text-gray-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"/></svg>
            复制链接
          </button>
          <div class="h-px bg-gray-200 dark:bg-gray-700 my-1"></div>
          <button @click="toggleContextFavorite" class="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
            <svg class="w-4 h-4" :class="contextMenu.isFavorited ? 'text-red-500 fill-current' : 'text-gray-500'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>
            {{ contextMenu.isFavorited ? '取消收藏' : '收藏文章' }}
          </button>
        </div>
      </div>
    </Teleport>
    <!-- 页脚 -->
    <Footer />
  </div>
</template>

<script setup lang="ts">
import AppNavBar from '@/components/AppNavBar.vue'
import { ref, onMounted, onUnmounted, computed, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import NavTree from '@/components/NavTree.vue'
import Footer from '@/components/Footer.vue'
import RecentArticles from '@/components/RecentArticles.vue'
import { t } from '@/utils/i18n'
import {HOT_TAGS} from '@/constants'
import {fetchWithFallback, formatDate, getEnvVariable, showSuccess} from "@/utils/tool";
import { passwordApi } from '@/utils/password';
import {addFavorite, isFavorite, removeFavorite} from "@/utils/favorites";
import type {FavoriteItem} from "@/utils/favorites";
import { lenis } from '@/main';

const isLoggedIn = ref(false);
const checkLogin = () => {
  try {
    const pwd = localStorage.getItem('blog-access-pwd') || '';
    isLoggedIn.value = !!pwd && passwordApi.verifyPassword(pwd).success;
  } catch {
    isLoggedIn.value = false;
  }
};


const allPosts = ref<any[]>([])
const latestPosts = ref<any[]>([])
const tree = ref<any>({})
const loading = ref(true)

// 侧栏更新日志：直接读 GitHub 仓库的提交记录，不手写。
// 限制：未认证的 GitHub API 每 IP 每小时只有 60 次，所以结果缓存 30 分钟；
// 拉取失败（限流 / 断网）就保持空列表，不显示这一块，也不报错打扰用户。
interface CommitItem { date: string; text: string; url: string; author: string; avatar: string }
const changelog = ref<CommitItem[]>([])
const GITHUB_REPO = 'WhiteFlaw/WhiteFlaw.github.io'
const CHANGELOG_CACHE_KEY = 'whiteflaw_blog_changelog'
const CHANGELOG_TTL = 1000 * 60 * 30

const loadChangelog = async () => {
  // 1. 先看缓存
  try {
    const raw = localStorage.getItem(CHANGELOG_CACHE_KEY)
    if (raw) {
      const { at, items } = JSON.parse(raw)
      if (Array.isArray(items) && Date.now() - at < CHANGELOG_TTL) {
        changelog.value = items
        return
      }
    }
  } catch { /* 缓存损坏就当没有 */ }

  // 2. 再请 GitHub（多要几条，因为下面要滤掉合并提交）
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/commits?per_page=12`)
    if (!res.ok) return
    const data = await res.json()
    if (!Array.isArray(data)) return

    changelog.value = data.map((c: any) => ({
      date: String(c?.commit?.author?.date ?? c?.commit?.committer?.date ?? '').slice(0, 10),
      // 合并请求的提交信息通常有换行，只显示第一行
      // noUncheckedIndexedAccess 下 split()[0] 是 string | undefined，补个兜底
      text: String(c?.commit?.message ?? '').split('\n')[0] ?? '',
      url: String(c?.html_url ?? ''),
      // author 为 null 表示提交者邮箱没关联到 GitHub 账号，退回提交里的姓名
      author: String(c?.author?.login ?? c?.commit?.author?.name ?? ''),
      avatar: String(c?.author?.avatar_url ?? ''),
    }))
      // 合并提交（Merge pull request / Merge branch）标题没有信息量，滤掉，只留实际改动
      .filter((c: CommitItem) => c.text && !/^Merge\s+(pull request|branch|remote-tracking)/i.test(c.text))
      .slice(0, 8)

    localStorage.setItem(CHANGELOG_CACHE_KEY, JSON.stringify({ at: Date.now(), items: changelog.value }))
  } catch { /* 静默失败 */ }
}
const isMobileMenuOpen = ref(false)

// 无限滚动 + 标签筛选
const pageSize = 12
const currentPage = ref(1)
const selectedTag = ref('')
const showBackTop = ref(false);
const headerScrolled = ref(false);

const handleScroll = () => {
  showBackTop.value = window.scrollY > 300;
  headerScrolled.value = window.scrollY > 20;
};

const scrollToTop = () => {
  lenis.scrollTo(0, { duration: 1 })
};

/* 点击卡片：克隆一份飞到屏幕中心并放大，动画结束再跳转。
 * 为什么不用 View Transitions API：Firefox 与旧版 Safari 不支持，
 * 而且它要求跳转前后元素共享 view-transition-name，改造成本更高、可控性更差。
 * 这里用"克隆 + FLIP"的思路，任何浏览器都能跑。
 * 动画期间用 flying 上锁，避免连点叠出好几份克隆。 */
const router = useRouter()
const flying = ref(false)

function openPostWithFlight(post: any, ev: MouseEvent) {
  // 带修饰键 / 中键 / 右键：交给浏览器默认行为（新标签页打开之类）
  if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return

  if (flying.value) {
    ev.preventDefault()
    return
  }

  const card = (ev.currentTarget as HTMLElement).closest('article') as HTMLElement | null
  if (!card) return

  ev.preventDefault()
  ev.stopPropagation()

  // 尊重"减少动画"偏好：直接跳转，不做飞行
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    router.push(post.path)
    return
  }

  flying.value = true

  const rect = card.getBoundingClientRect()
  const clone = card.cloneNode(true) as HTMLElement

  // 把克隆钉在卡片原来的位置，尺寸一致，先不做过渡
  Object.assign(clone.style, {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: '0',
    zIndex: '9999',
    pointerEvents: 'none',
    transformOrigin: 'top left',
    transition: 'none',
    borderRadius: '12px',
    overflow: 'hidden',
  })
  document.body.appendChild(clone)
  card.style.opacity = '0'

  // 目标：视口中心，最大 820×560
  const vw = window.innerWidth
  const vh = window.innerHeight
  const targetW = Math.min(vw * 0.72, 820)
  const targetH = Math.min(vh * 0.72, 560)
  // 等比缩放，宽、高两个上限同时生效。
  // 之前只按 targetW / rect.width 算，卡片宽高比与目标框不一致时，
  // 放大后的实际高度会偏离 targetH，垂直居中就算偏了（表现为"偏下"）。
  const scale = Math.min(targetW / rect.width, targetH / rect.height)
  const finalW = rect.width * scale
  const finalH = rect.height * scale
  const dx = (vw - finalW) / 2 - rect.left
  const dy = (vh - finalH) / 2 - rect.top

  requestAnimationFrame(() => {
    clone.style.transition =
      'transform 460ms cubic-bezier(0.22, 0.61, 0.36, 1), border-radius 460ms ease'
    clone.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`
    clone.style.borderRadius = '16px'
  })

  let done = false
  const finish = () => {
    if (done) return
    done = true
    clone.remove()
    flying.value = false
  }

  const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

  window.setTimeout(async () => {
    try {
      // 1. 放大到位后停 0.3s，让人看清落点
      await sleep(300)

      // 2. 黑幕盖住切换过程：新页面尚未渲染，直接切会闪一下白/灰
      const curtain = document.createElement('div')
      Object.assign(curtain.style, {
        position: 'fixed',
        inset: '0',
        background: '#000',
        opacity: '0',
        zIndex: '10000',
        pointerEvents: 'none',
        transition: 'opacity 200ms ease',
      })
      document.body.appendChild(curtain)
      // 强制回流一次，否则紧接着改 opacity 可能不会触发过渡
      void curtain.offsetHeight
      curtain.style.opacity = '1'
      await sleep(200)

      // 3. 全黑状态下跳转
      await router.push(post.path)
      await nextTick()
      finish()

      // 4. 新页面渲染出来了，再揭开黑幕
      await sleep(320)
      curtain.style.opacity = '0'
      await sleep(220)
      curtain.remove()
    } catch {
      // 跳转失败：把原卡片恢复，别让它一直透明
      card.style.opacity = ''
      finish()
    }
  }, 470)
}

// 右键快捷菜单
const contextMenu = ref({
  visible: false,
  x: 0,
  y: 0,
  post: null as any,
  isFavorited: false
});

const showContextMenu = (event: MouseEvent, post: any) => {
  const fav = isFavorite(post.path);
  contextMenu.value = {
    visible: true,
    x: event.clientX,
    y: event.clientY,
    post,
    isFavorited: fav
  };
};

const closeContextMenu = () => {
  contextMenu.value.visible = false;
};

const openInNewTab = () => {
  if (contextMenu.value.post) {
    window.open(contextMenu.value.post.path, '_blank');
    closeContextMenu();
  }
};

const copyContextLink = () => {
  if (contextMenu.value.post) {
    const url = window.location.origin + contextMenu.value.post.path;
    navigator.clipboard.writeText(url).then(() => {
      showSuccess('链接已复制');
    });
    closeContextMenu();
  }
};

const toggleContextFavorite = () => {
  if (contextMenu.value.post) {
    const post = contextMenu.value.post;
    if (contextMenu.value.isFavorited) {
      removeFavorite(post.path);
      contextMenu.value.isFavorited = false;
      showSuccess('已取消收藏');
    } else {
      const item: FavoriteItem = {
        path: post.path,
        title: post.title,
        date: post.date,
        cover: post.cover,
        tags: post.tags,
        excerpt: post.excerpt
      };
      addFavorite(item);
      contextMenu.value.isFavorited = true;
      showSuccess('已收藏');
    }
  }
};

// 热门标签（从常量中导入）
const hotTags = ref(HOT_TAGS)

const displayedPosts = computed(() => {
  let list = selectedTag.value
      ? allPosts.value.filter(p => p.tags?.includes(selectedTag.value))
      : allPosts.value

  // 按置顶属性和日期排序，置顶的文章排在前面
  const sorted = [...list].sort((a, b) => {
    // 如果其中一个是置顶文章，优先显示
    if (a.sticky && !b.sticky) return -1
    if (!a.sticky && b.sticky) return 1
    
    // 如果两个都是或都不是置顶文章，则按日期排序
    return new Date(b.date).getTime() - new Date(a.date).getTime()
  })

  return sorted.slice(0, currentPage.value * pageSize);
})
const maxAutoLoadPages = 5;
const hasMore = computed(() => {
  const total = selectedTag.value
      ? allPosts.value.filter(p => p.tags?.includes(selectedTag.value)).length
      : allPosts.value.length;

  const loadedCount = currentPage.value * pageSize;
  return loadedCount < Math.min(total, maxAutoLoadPages * pageSize);
})
const hasManualPagination = computed(() => {
  const total = selectedTag.value
      ? allPosts.value.filter(p => p.tags?.includes(selectedTag.value)).length
      : allPosts.value.length;
  return currentPage.value * pageSize < total;
});

// 无限滚动
let observer: IntersectionObserver | null = null
const loadMoreTrigger = ref<HTMLElement | null>(null)

const loadMore = async () => {
  if (!hasMore.value) return
  currentPage.value++
  await nextTick()
  setupObserver()
}

const setupObserver = () => {
  if (observer) observer.disconnect()
  nextTick(() => {
    if (loadMoreTrigger.value && hasMore.value) {
      observer = new IntersectionObserver(entries => {
        if (entries[0] && entries[0].isIntersecting) loadMore()
      }, { rootMargin: '400px' })
      observer.observe(loadMoreTrigger.value!)
    }
  })
}


const toggleMobileMenu = () => {
  isMobileMenuOpen.value = !isMobileMenuOpen.value
}

const openSearch = () => {
  window.dispatchEvent(new CustomEvent('open-search-modal'))
}

onMounted(() => {
  scrollToTop()
  // 更新日志不阻塞首屏：发起请求即可，回来自己更新
  loadChangelog()
})
onMounted(async () => {
  checkLogin();
  try {
    window.addEventListener('scroll', handleScroll);
    const navName=getEnvVariable('WF_BLOG_NAV_NAME')
    const treeName=getEnvVariable('WF_BLOG_TREE_NAME')
    const base=getEnvVariable('VITE_BASE')||'/'
    const [navRes, treeRes] = await Promise.all([
      fetchWithFallback([`${base}generated/${navName}`,`${base}generated/nav.json`],'导航数据'),
      fetchWithFallback([`${base}generated/${treeName}`,`${base}generated/tree.json`],'树级数据')
    ])

    const posts = await navRes.json()
    
    // 按置顶属性和日期排序，置顶的文章排在前面
    const sorted = [...posts].sort((a: any, b: any) => {
      // 如果其中一个是置顶文章，优先显示
      if (a.sticky && !b.sticky) return -1
      if (!a.sticky && b.sticky) return 1
      
      // 如果两个都是或都不是置顶文章，则按日期排序
      return new Date(b.date).getTime() - new Date(a.date).getTime()
    })

    allPosts.value = sorted
    latestPosts.value = sorted.slice(0, 10)
    tree.value = await treeRes.json()
  } catch (err) {
    console.error('加载失败:', err)
  } finally {
    loading.value = false
    await nextTick()
    setupObserver()
  }
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
  if (observer) observer.disconnect()
})
</script>

<style scoped>
.slide-up-fade-enter-active,
.slide-up-fade-leave-active {
  transition: all 0.3s ease;
}

.slide-up-fade-enter-from {
  opacity: 0;
  transform: translateY(20px);
}

.slide-up-fade-leave-to {
  opacity: 0;
  transform: translateY(20px);
}
</style>
