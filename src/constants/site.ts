import { getEnvVar } from './env'

// 站点配置 - 支持环境变量覆盖
export const SITE_CONFIG = {
  icon: getEnvVar('VITE_SITE_ICON', 'Wf'),
  title: getEnvVar('VITE_SITE_TITLE', `WhiteFlaw's blog`),
  description: getEnvVar('VITE_SITE_DESCRIPTION', 'Time to mix drinks and change lives.'),
  author: getEnvVar('VITE_SITE_AUTHOR', 'WhiteFlaw'),
  keywords: (getEnvVar('VITE_SITE_KEYWORDS', '博客,技术')||'').split(',').map(k => k.trim()),
  email: getEnvVar('VITE_SITE_EMAIL', ''),
  socialLinks: {
    github: getEnvVar('VITE_SOCIAL_GITHUB', 'https://github.com/WhiteFlaw/WhiteFlaw.github.io')
  },
  foot: {
    github: getEnvVar('VITE_FOOT_GITHUB', 'https://github.com/WhiteFlaw/WhiteFlaw.github.io'),
  }
}

// 仓库地址
export const GIT_REPO = SITE_CONFIG.socialLinks.github

// 更新日志：构建时从 GitHub 提交记录生成静态 JSON，前端只读这个文件
export const CHANGELOG_CONFIG = {
  // owner/name 形式，构建时用它请求 commits
  repo: getEnvVar('VITE_CHANGELOG_REPO', 'WhiteFlaw/WhiteFlaw.github.io'),
  // 相对 public/ 的产物路径，插件写这里、前端读这里
  file: 'generated/changelog.json',
  // 最多取多少条提交
  limit: Number(getEnvVar('VITE_CHANGELOG_LIMIT', '12')) || 12
}

// Giscus 评论系统配置 https://giscus.app/zh-CN
export const GISCUS_CONFIG = {
  enabled: getEnvVar('VITE_GISCUS_ENABLED', 'true') === 'true', // 启用评论系统
  repo: getEnvVar('VITE_GISCUS_REPO', 'WhiteFlaw/WhiteFlaw.github.io'), // GitHub 仓库（必须与下面的 repoId 属于同一个仓库）
  repoId: getEnvVar('VITE_GISCUS_REPO_ID', 'MDEwOlJlcG9zaXRvcnkzMjk1MTEzNTM='), // 仓库 ID
  category: getEnvVar('VITE_GISCUS_CATEGORY', 'Announcements'), // Discussion 分类
  categoryId: getEnvVar('VITE_GISCUS_CATEGORY_ID', 'DIC_kwDOE6Pxuc4DG2-C'), // 分类 ID
  mapping: getEnvVar('VITE_GISCUS_MAPPING', 'specific'), // 映射方式（specific：用下面传入的 term，即解码后的文章路径）
  strict: getEnvVar('VITE_GISCUS_STRICT', 'false') === 'true', // 严格匹配
  reactionsEnabled: getEnvVar('VITE_GISCUS_REACTIONS', 'true') === 'true', // 启用反应
  emitMetadata: getEnvVar('VITE_GISCUS_METADATA', 'false') === 'true', // 发送元数据
  inputPosition: getEnvVar('VITE_GISCUS_POSITION', 'top'), // 输入框位置
  lang: getEnvVar('VITE_GISCUS_LANG', 'zh-CN') // 语言
}

// 热门标签 - 支持环境变量配置（逗号分隔）
// 顺序按文章数从多到少排，只放文章够多的类型（每类 ≥4 篇），
// 太冷门的标签留在文章里，不占筛选栏。
const hotTagsStr = getEnvVar(
  'VITE_HOT_TAGS',
  '前端, JavaScript, Vue2, Vue3, Element, 后端, 数据结构, AI绘图, 踩坑记录, 浏览器 API, CSS, Node.js, webpack, 微信小程序, Auto.js, 数据库, 计算机基础, 原型与继承, 性能优化'
) || ''
// @ts-ignore
export const HOT_TAGS = hotTagsStr.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0)
