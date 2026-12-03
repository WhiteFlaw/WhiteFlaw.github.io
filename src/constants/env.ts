// 简单的环境变量读取函数（用于 vite.config.ts 等不能使用路径别名的场景）
export function getEnvVar(key: string, defaultValue: string): string {
  // 在 Node.js 环境中（如 vite.config.ts）
  //@ts-ignore
  if (typeof process !== 'undefined' && process.env) {
    //@ts-ignore
    return process.env[key] || defaultValue
  }
  // 在浏览器环境中（Vite 会替换 import.meta.env）
  // @ts-ignore
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    // @ts-ignore
    return import.meta.env[key] || defaultValue
  }
  return defaultValue
}
