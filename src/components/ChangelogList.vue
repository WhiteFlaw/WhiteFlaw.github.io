<!--
  更新日志
  -----------------------------------------------------------------------------
  首页左侧栏底部（桌面临）和移动端抽屉底部各放一份，所以用 variant 区分布局，
  数据和加载逻辑共用：模块级 loadTask 保证两个实例加起来只发一次请求。

  三种状态都占着位置：拉取中显示骨架屏、成功显示列表、失败显示空状态。
  之前是 v-if 整块，拉不到时连标题一起消失，侧栏会突然塌一块。
-->
<template>
  <div :class="rootClass" v-bind="isDrawer ? { 'data-lenis-prevent': '' } : {}">
    <h3 class="text-lg font-bold mb-4 flex items-center gap-2 theme-title">
      <IconCarbonRecentlyViewed class="w-5 h-5 text-cyber-500" />
      更新日志
    </h3>

    <div class="bg-gray-50 theme-panel rounded-xl p-4">
      <ul v-if="loading" :class="skeletonClass">
        <li v-for="i in skeletonRows" :key="i" class="flex gap-2.5 animate-pulse">
          <div class="w-6 h-6 rounded-full bg-gray-200 dark:bg-gray-700 flex-shrink-0 mt-0.5"></div>
          <div class="min-w-0 flex-1 space-y-2">
            <div class="h-2.5 w-24 rounded bg-gray-200 dark:bg-gray-700"></div>
            <div class="h-2.5 w-full rounded bg-gray-200 dark:bg-gray-700"></div>
            <div v-if="isSidebar" class="h-2.5 w-2/3 rounded bg-gray-200 dark:bg-gray-700"></div>
          </div>
        </li>
      </ul>

      <ul v-else-if="items.length" :class="listClass" v-bind="isSidebar ? { 'data-lenis-prevent': '' } : {}">
        <li v-for="(item, i) in items" :key="i" class="flex gap-2.5">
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

      <p v-else :class="emptyClass">暂时没拉到更新记录</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { CHANGELOG_CONFIG } from '@/constants'
import { getEnvVariable } from '@/utils/tool'

interface ChangelogItem {
  date: string
  text: string
  url: string
  author: string
  avatar: string
}

const props = withDefaults(defineProps<{ variant?: 'sidebar' | 'drawer' }>(), {
  variant: 'sidebar',
})

const isSidebar = computed(() => props.variant === 'sidebar')
const isDrawer = computed(() => !isSidebar.value)

const rootClass = computed(() =>
  isSidebar.value
    ? 'hidden lg:block flex-shrink-0 px-6 pb-4 pt-5'
    : 'flex-shrink-0 lg:hidden p-6 border-t border-gray-200 dark:border-gray-700 max-h-[40vh] overflow-y-auto pr-2'
)

// 桌面侧栏是固定高度、内部滚动；抽屉里跟着外层一起滚
const listClass = computed(() =>
  isSidebar.value ? 'space-y-3 h-[160px] overflow-y-auto pr-2 toc-scrollbar fade-bottom' : 'space-y-3'
)
const skeletonClass = computed(() => (isSidebar.value ? 'space-y-3 h-[160px]' : 'space-y-3'))
const skeletonRows = computed(() => (isSidebar.value ? 4 : 3))
const emptyClass = computed(() =>
  isSidebar.value
    ? 'h-[160px] flex items-center justify-center text-xs text-gray-400 theme-text'
    : 'text-xs text-gray-400 theme-text pt-4 pb-20 text-center'
)

// 两个实例共用同一次请求：谁先挂载谁发起，另一个直接复用这个 Promise
let loadTask: Promise<ChangelogItem[]> | null = null

function loadChangelog(): Promise<ChangelogItem[]> {
  if (!loadTask) {
    const base = getEnvVariable('VITE_BASE') || '/'
    loadTask = fetch(`${base}${CHANGELOG_CONFIG.file}`, { signal: AbortSignal.timeout(5000) })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => (Array.isArray(data) ? (data as ChangelogItem[]) : []))
      .catch(() => [])
  }
  return loadTask
}

const items = ref<ChangelogItem[]>([])
const loading = ref(true)

onMounted(async () => {
  items.value = await loadChangelog()
  loading.value = false
})
</script>
