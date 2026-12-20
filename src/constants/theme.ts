/**
 * 全站主题色的唯一来源。换主题色只改这个文件，不用再满仓库找 hex。
 *
 * - THEME_SHADES 会作为 UnoCSS 的 cyber-* 色阶（text-cyber-500、bg-cyber-600/20 …），
 *   同时也是 primary 这个颜色。
 * - 同一份色阶还会由 UnoCSS preflight 注入成 :root 上的 CSS 变量：
 *   --theme-50 ~ --theme-950，以及 rgba() 用的 --theme-<阶>-rgb。
 *   global.css、github-markdown.css、App.vue、tool.ts、index.html 都引用这些变量取主题色。
 *
 * 换色：把下面这组色阶整组换成另一套（比如 Tailwind 的 blue / emerald / rose）即可，
 * 改完重启开发服务器（uno.config 和注入的 CSS 变量都会重新生成）。
 * 当前用的是 Tailwind Sky 蓝。
 */
export const THEME_SHADES = {
    50: '#f0f9ff',
    100: '#e0f2fe',
    200: '#bae6fd',
    300: '#7dd3fc',
    400: '#38bdf8',
    500: '#0ea5e9',
    600: '#0284c7',
    700: '#0369a1',
    800: '#075985',
    900: '#0c4a6e',
    950: '#082f49',
} as const

/** 主色（= 色阶 500） */
export const THEME_PRIMARY = THEME_SHADES[500]

/** #rrggbb -> "r, g, b"，供 rgba(var(--theme-500-rgb), 0.35) 这种写法使用 */
function rgbTriplet(hex: string): string {
    const n = parseInt(hex.slice(1), 16)
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`
}

/** 由 THEME_SHADES 生成 :root 的 CSS 变量，UnoCSS 把它作为 preflight 注入 */
export function themeCSSVariables(): string {
    const lines = Object.entries(THEME_SHADES).flatMap(([shade, hex]) => [
        `  --theme-${shade}: ${hex};`,
        `  --theme-${shade}-rgb: ${rgbTriplet(hex)};`,
    ])
    return `:root {\n${lines.join('\n')}\n  --theme-primary: ${THEME_PRIMARY};\n}`
}
