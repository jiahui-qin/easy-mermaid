import type { UiConfig } from '../types';
import { injectInit, mapRenderedLineToSource } from './injectInit';
import { autoAlignSubgraphs } from './autoAlign';
import { getPreset, presetSvgCss } from './presets';
import { ensureHandFonts } from './handFonts';

type MermaidApi = (typeof import('mermaid'))['default'];

let mermaidPromise: Promise<MermaidApi> | null = null;
let elkPromise: Promise<void> | null = null;
/** mermaid.render 会读写内部临时 DOM/状态，串行化避免快速改参数时并发渲染互相踩踏 */
let renderQueue: Promise<unknown> = Promise.resolve();

export interface RenderResult {
  ok: boolean;
  svg?: string;
  error?: string;
  errorLine?: number;
}

/**
 * mermaid 按需动态加载（首屏不必等整包解析）。
 * strict 安全级别：关闭 HTML 标签直通与 click 回调，标签文本仍保留 <br/> 等基础 HTML。
 */
function getMermaid(): Promise<MermaidApi> {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid')
      .then((mod) => {
        const mermaid = mod.default;
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' });
        return mermaid;
      })
      .catch((err) => {
        mermaidPromise = null;
        throw err;
      });
  }
  return mermaidPromise;
}

async function ensureElk(mermaid: MermaidApi): Promise<void> {
  if (!elkPromise) {
    elkPromise = import('@mermaid-js/layout-elk')
      .then((elk) => {
        mermaid.registerLayoutLoaders(elk.default);
      })
      .catch((err) => {
        elkPromise = null;
        throw err;
      });
  }
  await elkPromise;
}

export function renderMermaid(code: string, cfg: UiConfig): Promise<RenderResult> {
  const task = renderQueue.then(() => renderOnce(code, cfg));
  renderQueue = task.catch(() => undefined);
  return task;
}

async function renderOnce(code: string, cfg: UiConfig): Promise<RenderResult> {
  const id = `bm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    const mermaid = await getMermaid();
    if (cfg.renderer === 'elk') await ensureElk(mermaid);
    // 手写体是自托管 webfont：先等字体就绪再渲染，避免首帧掉回系统字体
    if (cfg.fontFamily.includes('BM ')) await ensureHandFonts();

    let processed = code;
    if (cfg.autoAlignSubgraphs) processed = autoAlignSubgraphs(processed);
    processed = applyDirection(processed, cfg.direction);
    const full = injectInit(processed, cfg);

    const { svg } = await mermaid.render(id, full);
    // mermaid 会在 svg 上写死 style="max-width: XXpx"，顶掉才能让图随容器自适应
    const sized = svg.replace('<svg ', '<svg width="100%" ').replace(/style="([^"]*)"/, (_m, body) => {
      const cleaned = String(body)
        .split(';')
        .filter((kv: string) => kv.trim() && !/^\s*(max-width|width)\s*:/.test(kv))
        .join(';');
      return `style="${cleaned}"`;
    });
    return { ok: true, svg: polishSvg(sized, cfg) };
  } catch (e: any) {
    const msg = e?.message ?? String(e);
    const lineMatch = /line\s+(\d+)/i.exec(msg);
    return {
      ok: false,
      error: msg,
      errorLine: lineMatch ? mapRenderedLineToSource(parseInt(lineMatch[1], 10)) : undefined,
    };
  } finally {
    cleanupMermaidNodes(id);
  }
}

/** mermaid 渲染失败时可能在 body 残留临时节点，清掉避免泄漏与 id 冲突 */
function cleanupMermaidNodes(id: string) {
  if (typeof document === 'undefined') return;
  for (const nodeId of [`d${id}`, id]) {
    const el = document.getElementById(nodeId);
    if (el && el.parentElement === document.body) el.remove();
  }
}

const CSS_COLOR_RE =
  /^(#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|(?:rgb|rgba|hsl|hsla)\(\s*[0-9.%,\s/]+\)|transparent)$/i;

/** 颜色进入 <style> 前必须过白名单，防止从分享链接/草稿闭合样式标签注入节点 */
function sanitizeCssColor(v: string | undefined, fallback: string): string {
  if (typeof v === 'string' && v.length <= 64 && CSS_COLOR_RE.test(v.trim())) return v.trim();
  return fallback;
}

/**
 * 渲染后的全局润色层：往 SVG 里注入一段 <style> + 圆角属性，
 * 不依赖具体预设，统一提升所有图的质感。
 *
 * - 连线圆角端点/折角：ELK 正交折线转角更柔和
 * - 边标签同色系光晕：标签压在连线上时依然清晰
 * - 子图标题上色：mermaid 把 cluster 标题硬编码成 #000000，
 *   暗色主题下黑字深底几乎不可读，这里按 cfg.clusterLabelColor 覆盖
 * - 节点/cluster 圆角：现代预设的标志性观感（radius=0 时跳过）
 * - 节点微投影：几乎不可察觉的一层，把节点从纸面里"托"起来
 *   （已有 filter 属性的元素跳过，避免覆盖 handDrawn 的内置投影）
 *
 * 预设装饰 CSS 只按 cfg.preset 从内置预设读取（presetSvgCss），
 * 不接收状态/链接里的任意 CSS；需要时用 !important 覆盖通用层。
 *
 * 导出的 PNG/JPG 走 exportImage 的 foreignObject→text 转换，
 * <style> 与 shape 属性都会保留，润色效果同样生效。
 */
function polishSvg(svg: string, cfg: UiConfig): string {
  const dark = cfg.theme === 'dark';
  const halo = dark ? 'rgba(9,11,22,0.85)' : 'rgba(255,255,255,0.92)';
  const shadow = dark ? 'rgba(0,0,0,0.35)' : 'rgba(15,23,42,0.07)';
  const clusterLabel = sanitizeCssColor(
    cfg.clusterLabelColor,
    dark ? '#cbd5e1' : '#475569'
  );
  const inkWidth = Math.max(0.5, Math.min(4, cfg.handDrawnStrokeWidth));
  const handDrawnCss = cfg.look === 'handDrawn'
    ? '.rough-node .basic.label-container > path:last-child,.cluster > g > path:last-child,.flowchart-link:not(.edge-thickness-invisible){stroke-width:' + inkWidth + 'px !important;}'
    : '';
  // Classic / GitHub 声明 polish: 'flat'：不进通用润色层，保持原生或 Primer 的扁平质感
  const flat = getPreset(cfg.preset).cfg.polish === 'flat';
  const genericCss = flat
    ? ''
    : '.edgePath .path,.flowchart-link{stroke-linecap:round;stroke-linejoin:round;}' +
      '.edgeLabel p{text-shadow:0 0 3px ' + halo + ',0 0 3px ' + halo + ';}' +
      '.node > :is(rect,polygon,circle,ellipse,path):not([filter]){filter:drop-shadow(0 1px 1.5px ' + shadow + ');}';
  const css =
    genericCss +
    '.cluster-label span{color:' + clusterLabel + ' !important;}' +
    '.cluster text{fill:' + clusterLabel + ' !important;}' +
    presetSvgCss(cfg.preset) +
    handDrawnCss;

  const paper = cfg.backgroundPattern === 'dots'
    ? '<defs><pattern id="bm-dot-grid" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.65" fill="#cbd5e1" opacity="0.75"/></pattern></defs>' +
      '<rect x="0" y="0" width="100%" height="100%" fill="url(#bm-dot-grid)" pointer-events="none"/>'
    : '';
  let out = svg.replace(/<svg([^>]*)>/, `<svg$1>${paper}<style>${css}</style>`);

  const r = Math.max(0, Math.round(cfg.radius ?? 0));
  if (r > 0) {
    // 节点矩形（class="basic label-container"，stadium 等自带 rx 的形状不动）
    out = out.replace(
      /<rect(?=[^>]*class="basic label-container")(?![^>]*\brx=)/g,
      `<rect rx="${r}"`
    );
    // cluster 矩形圆角略大一点，跟节点形成层次
    out = out.replace(
      /(<g class="cluster[^>]*>\s*<rect)(?![^>]*\brx=)/g,
      `$1 rx="${Math.min(r + 2, 12)}"`
    );
  }
  return out;
}

/** 仅用于验证 SVG 装饰与背景不会依赖 DOM 或浏览器截图。 */
export const _testables = { polishSvg, sanitizeCssColor };

/**
 * 把源码首行的图类型 + 方向声明改写成 cfg.direction 指定的方向。
 * 匹配 `graph TB` / `flowchart LR` 等；若首行不含方向则补上。
 */
export function applyDirection(code: string, dir: string): string {
  // 方向只在首行内匹配（[^\S\n] 吃同行空白但不跨行）：
  // `graph\n  A --> B` 这种没写方向的源码，如果允许 \s+ 跨行，
  // 补方向时会把 dir 插到第二行行首，直接破坏源码
  const re = /^(graph|flowchart)([^\S\n]+(TB|LR|BT|RL|td|tb|lr|bt|rl))?/i;
  const m = re.exec(code);
  if (!m) return code;
  // 只保留图类型关键字，方向统一重写成 cfg.direction
  return code.slice(0, m.index) + m[1] + ' ' + dir + code.slice(m.index + m[0].length);
}
