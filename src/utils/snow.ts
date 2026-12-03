/**
 * 像素风暴雪（canvas 版）
 *
 * 为什么要用 canvas 而不是 DOM：几百个方块如果做成 <div>，
 * 每帧改 transform 会触发几百次样式计算和合成层更新；
 * canvas 只是同一张画布上多画几笔，开销小得多。
 *
 * 回收策略：雪花落出屏幕（或吹出左边）就回收，再从顶部随机重生。
 * 这样天然无缝 —— 不需要"铺两层、只移动一层"那种拼接技巧。
 *
 * 四层纵深：越近越大，越快，飘得越远，越亮。
 * 风统一从右往左。
 */

interface Flake {
  /** 所属层的下标。回收重生时按它取速度/尺寸/透明度，不靠尺寸反查 */
  layer: number
  x: number
  y: number
  size: number
  speed: number   // 垂直下落速度 px/s
  drift: number   // 水平漂移速度 px/s（正数 = 向右，负数 = 向左）
  alpha: number
}

interface LayerSpec {
  count: number
  sizeMin: number
  sizeMax: number
  speedMin: number
  speedMax: number
  driftMin: number
  driftMax: number
  alphaMin: number
  alphaMax: number
}

/**
 * 帧间隔下限（ms）。
 * 雪是永不停歇的动画，跑满 60fps 时每秒要做上万次绘制调用。
 * 这种慢速飘落限到 24fps 视觉几乎无差别，主线程与 GPU 占用直接砍掉六成。
 */
const FRAME_INTERVAL = 1000 / 24

/**
 * 画布物理像素预算（约 160 万）。
 * 雪花是 2~6px 的硬边方块，用不着高分辨率；而 4K 屏按 dpr=2 算就是
 * 3300 万像素，每秒清屏 24 次，核显根本扛不住。超出预算就按比例降采样。
 */
const MAX_CANVAS_PIXELS = 1_600_000

/**
 * 环形域的缓冲带：粒子在屏幕外留出这么宽再绕回来，
 * 保证绕回动作发生在看不见的地方，不会在可见区里"瞬移"。
 */
const WRAP_PAD_X = 140
const WRAP_PAD_Y = 100

/** 雪花颜色：深色底用浅灰，浅色底用深灰，否则任一方都会看不见 */
const SNOW_COLOR_DARK = '#9ca3af'
const SNOW_COLOR_LIGHT = '#64748b'

const currentSnowColor = () =>
  document.documentElement.classList.contains('dark') ? SNOW_COLOR_DARK : SNOW_COLOR_LIGHT

/** 四层规格：远 → 近。片数比之前略多，因为环形域里有一部分在屏幕外 */
const LAYERS: LayerSpec[] = [
  // 远景：小而密，慢，淡
  { count: 48, sizeMin: 2, sizeMax: 2, speedMin: 55, speedMax: 80, driftMin: -30, driftMax: -55, alphaMin: 0.18, alphaMax: 0.42 },
  // 中景
  { count: 40, sizeMin: 3, sizeMax: 4, speedMin: 85, speedMax: 120, driftMin: -55, driftMax: -95, alphaMin: 0.28, alphaMax: 0.6 },
  // 近景：最大最快最亮
  { count: 30, sizeMin: 5, sizeMax: 6, speedMin: 140, speedMax: 200, driftMin: -90, driftMax: -150, alphaMin: 0.45, alphaMax: 0.85 },
  // 最前：快速掠过的小片，制造速度感
  { count: 32, sizeMin: 2, sizeMax: 3, speedMin: 110, speedMax: 160, driftMin: -100, driftMax: -170, alphaMin: 0.25, alphaMax: 0.55 },
]

const rand = (min: number, max: number) => min + Math.random() * (max - min)

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * 挂载雪景，返回销毁函数。
 * 只应调用一次；调用前若已有实例，请先销毁。
 */
/** 已挂载的雪的清理函数；非 null 表示已经在跑，避免重复创建 canvas 和 rAF 循环 */
let mounted: (() => void) | null = null

/**
 * 挂载雪景。重复调用只会生效一次 ——
 * 每次调用都会新建 canvas 并启动一个 rAF 循环，重复调用等于叠了好几层，非常耗帧。
 */
export function initSnow(): () => void {
  if (mounted) return mounted
  // 尊重"减少动画"偏好：干脆不画，比画一张静止的雪更省事
  if (prefersReducedMotion()) return () => {}

  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = [
    'position: fixed',
    'inset: 0',
    'width: 100%',
    'height: 100%',
    'pointer-events: none',
    'z-index: -1',
  ].join(';')
  document.body.appendChild(canvas)

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    canvas.remove()
    return () => {}
  }

  let width = 0   // CSS 像素宽
  let height = 0  // CSS 像素高
  let flakes: Flake[] = []
  let rafId = 0
  let lastTime = 0
  let running = false

  /** 生成一片雪。位置在"屏幕 + 缓冲带"这个环形域里均匀铺开 */
  const makeFlake = (layerIndex: number): Flake => {
    const spec = LAYERS[layerIndex]!
    const size = Math.round(rand(spec.sizeMin, spec.sizeMax)) // 整数尺寸 = 像素感

    // 覆盖范围必须比屏幕宽两侧各一个缓冲带，且初始 y 铺满整屏。
    // 早期版本只在顶部一小段出生、飘出屏幕再回收，结果雪全挤在
    // 右上到左下这条轨迹带上，左上和右下是空的。
    return {
      layer: layerIndex,
      x: rand(-WRAP_PAD_X, width + WRAP_PAD_X),
      y: rand(-WRAP_PAD_Y, height),
      size,
      speed: rand(spec.speedMin, spec.speedMax),
      drift: rand(spec.driftMin, spec.driftMax),
      alpha: rand(spec.alphaMin, spec.alphaMax),
    }
  }

  /** 按规格重建全部雪花 */
  const respawnAll = () => {
    flakes = []
    for (let li = 0; li < LAYERS.length; li++) {
      const spec = LAYERS[li]!
      for (let i = 0; i < spec.count; i++) flakes.push(makeFlake(li))
    }
  }

  /** 尺寸变化：按像素预算重设画布，并重建雪花避免坐标错位 */
  const resize = () => {
    width = window.innerWidth
    height = window.innerHeight

    // dpr 先封顶 2，再按像素预算压一层：4K 屏光清屏就是几千万像素，
    // 而降采样对 2~6px 的方块几乎看不出区别。
    const dprCap = Math.min(window.devicePixelRatio || 1, 2)
    const budgetScale = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(width * height, 1))
    // 下限 0.5：再低就糊得明显了
    const scale = Math.max(0.5, Math.min(dprCap, budgetScale))

    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    // 收尾时关掉抗锯齿，方块边缘保持硬边
    ctx.imageSmoothingEnabled = false
    respawnAll()
  }

  const step = (delta: number) => {
    ctx.clearRect(0, 0, width, height)
    // ⚠️ 必须显式指定颜色：canvas 的 fillStyle 默认是黑色，
    // 在深色背景上等于什么都没画（这就是之前"完全看不见"的真正原因）
    ctx.fillStyle = currentSnowColor()

    const xSpan = width + WRAP_PAD_X * 2
    const ySpan = height + WRAP_PAD_Y

    for (const f of flakes) {
      f.y += f.speed * delta
      f.x += f.drift * delta

      // 环形环绕：吹出左边的从右边接回来，落到底部的从顶部再来一遍。
      // 不回收重生，因为"重生"只能发生在顶部一小段，屏幕上下密度就不均了。
      if (f.x < -WRAP_PAD_X) f.x += xSpan
      else if (f.x > width + WRAP_PAD_X) f.x -= xSpan
      if (f.y > height + WRAP_PAD_Y) f.y -= ySpan

      // 缓冲带里的不画
      if (f.x < -f.size || f.x > width || f.y < -f.size || f.y > height) continue

      ctx.globalAlpha = f.alpha
      // 用矩形而不是路径：像素方块就是要硬边直角
      ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size)
    }

    ctx.globalAlpha = 1
  }

  const frame = (time: number) => {
    if (!running) return

    // 限帧：距上一帧不足 FRAME_INTERVAL 就跳过本次绘制，只继续排队
    if (time - lastTime < FRAME_INTERVAL) {
      rafId = requestAnimationFrame(frame)
      return
    }

    // delta 上限 50ms：切回标签页时避免雪瞬间"跳"一大段
    const delta = Math.min((time - lastTime) / 1000, 0.05)
    lastTime = time
    step(delta)
    rafId = requestAnimationFrame(frame)
  }

  const start = () => {
    if (running) return
    running = true
    lastTime = performance.now()
    rafId = requestAnimationFrame(frame)
  }

  const stop = () => {
    running = false
    if (rafId) cancelAnimationFrame(rafId)
    rafId = 0
  }

  // 标签页切走时停掉，别在后台空转
  const onVisibility = () => {
    if (document.hidden) stop()
    else start()
  }

  const onResize = () => resize()

  resize()
  start()
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('resize', onResize, { passive: true })

  // 返回销毁函数，并记录到 mounted
  const dispose = () => {
    mounted = null
    stop()
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('resize', onResize)
    canvas.remove()
    flakes = []
  }
  mounted = dispose
  return dispose
}
