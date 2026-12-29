import type { UiConfig } from '../types';

/**
 * mermaid 的 %%{init}%% 指令会消毒 themeVariables 的值：
 * 只有 /^[\d "#%(),.;A-Za-z]+$/ 内的字符能存活，其余一律清空成 ""。
 * 连字符 - 不在白名单里，于是 sans-serif / monospace / system-ui 这些
 * generic family 会让整条字体栈被静默清空、回落 mermaid 默认字体
 * （之前 7 个预设里 5 个的字体栈以 sans-serif 结尾，全部中招）。
 * 这里按逗号拆条、丢弃含白名单外字符的条目；浏览器对缺失的 generic
 * family 有隐式回退，视觉效果与显式写 sans-serif 基本一致。
 */
const MERMAID_TV_SAFE = /^[\d "#%(),.;A-Za-z]+$/;
const FALLBACK_STACK = 'Arial';

function sanitizeFontStack(stack: string): string {
  const entries = stack
    .split(',')
    .map((s) => s.trim().replace(/'/g, '"'))
    .filter((s) => s.length > 0 && MERMAID_TV_SAFE.test(s));
  return entries.length > 0 ? entries.join(', ') : FALLBACK_STACK;
}

/** 导出仅为单测使用（见 src/core/__tests__/injectInit.test.ts） */
export const _testables = { sanitizeFontStack };

/**
 * 把用户配置合并成 mermaid 的 init 配置对象。
 * 当 mermaidTheme === 'default' 时，直接用 mermaid 内置 default 主题，
 * 不传 themeVariables，让 mermaid 自行解析完整色板（与 GitHub 完全一致）。
 */
function pickString(v: unknown, fallback: string): string {
  return typeof v === 'string' && v.trim() !== '' ? v : fallback;
}

export function buildMermaidConfig(cfg: UiConfig): Record<string, unknown> {
  const flowchart: Record<string, unknown> = {
    defaultRenderer: cfg.renderer,
    curve: cfg.curve,
    nodeSpacing: cfg.nodeSpacing,
    rankSpacing: cfg.rankSpacing,
    padding: cfg.padding,
    htmlLabels: true,
  };

  if (cfg.mermaidTheme === 'default') {
    return {
      startOnLoad: false,
      look: cfg.look,
      theme: 'default',
      flowchart,
    };
  }

  const dark = cfg.theme === 'dark';
  const themeVariables: Record<string, unknown> = {
    fontSize: `${cfg.fontSize}px`,
    fontFamily: sanitizeFontStack(cfg.fontFamily),
    primaryColor: cfg.primaryColor,
    primaryBorderColor: cfg.primaryBorderColor,
    primaryTextColor: dark ? '#e5e7eb' : '#1f2937',
    textColor: dark ? '#e2e8f0' : '#334155',
    nodeTextColor: dark ? '#e2e8f0' : '#334155',
    lineColor: cfg.lineColor,
    clusterBkg: cfg.clusterBkg,
    clusterBorder: dark ? '#3a4a63' : '#dde5ef',
    ...cfg.extraThemeVariables,
    // 面板控件是节点填充/描边的唯一来源：高级 JSON 里的旧 mainBkg / nodeBorder 键不允许覆盖，
    // 避免两套颜色变量打架导致面板改色无效或强调色消失。
    mainBkg: cfg.primaryColor,
    nodeBorder: cfg.primaryBorderColor,
  };

  const background = pickString(themeVariables.background, dark ? '#0c0a09' : '#ffffff');
  const nodeText = pickString(
    themeVariables.nodeTextColor,
    pickString(themeVariables.textColor, dark ? '#e2e8f0' : '#334155')
  );
  // 注意：当前 mermaid 流程图的节点/连线标签实际取 primaryTextColor（不是 nodeTextColor），
  // 预设把该键设为正文色；nodeTextColor / textColor 同时保持一致，供其他图型与派生使用。
  const accent = pickString(themeVariables.primaryTextColor, cfg.primaryBorderColor);

  // 跨图表兜底：时序 / 状态 / 类图 / 甘特图都从同一组基础色派生；
  // 预设可在 extraThemeVariables 中覆盖同名键（便签、任务状态、饼图等）。
  const derived: Record<string, unknown> = {
    background,
    actorBkg: cfg.primaryColor,
    actorBorder: cfg.primaryBorderColor,
    actorTextColor: nodeText,
    actorLineColor: cfg.primaryBorderColor,
    labelBoxBkgColor: cfg.primaryColor,
    labelBoxBorderColor: cfg.primaryBorderColor,
    labelTextColor: nodeText,
    loopTextColor: nodeText,
    signalColor: cfg.lineColor,
    signalTextColor: nodeText,
    classText: nodeText,
    transitionColor: cfg.lineColor,
    transitionLabelColor: nodeText,
    stateLabelColor: nodeText,
    stateBkg: cfg.clusterBkg,
    stateBorder: cfg.primaryBorderColor,
    compositeBackground: cfg.clusterBkg,
    compositeTitleBackground: background,
    compositeBorder: cfg.primaryBorderColor,
    labelBackgroundColor: background,
    taskBkgColor: cfg.primaryColor,
    taskBorderColor: cfg.primaryBorderColor,
    taskTextColor: nodeText,
    taskTextLightColor: nodeText,
    taskTextDarkColor: nodeText,
    taskTextOutsideColor: nodeText,
    taskTextClickableColor: nodeText,
    activeTaskBkgColor: cfg.clusterBkg,
    activeTaskBorderColor: accent,
    doneTaskBkgColor: dark ? '#3a3a3a' : '#e7e5e4',
    doneTaskBorderColor: dark ? '#71717a' : '#a8a29e',
    critBkgColor: dark ? '#4a1f1f' : '#fee2e2',
    critBorderColor: dark ? '#f87171' : '#ef4444',
    gridColor: dark ? '#3a3a3a' : '#e7e5e4',
    todayLineColor: accent,
    sectionBkgColor: cfg.clusterBkg,
    altSectionBkgColor: background,
    sectionBkgColor2: cfg.primaryColor,
    noteBkgColor: dark ? '#33302a' : '#fef3c7',
    noteBorderColor: dark ? '#8a7a4a' : '#d4a72c',
    noteTextColor: dark ? '#e7e5e4' : '#422006',
    activationBkgColor: cfg.clusterBkg,
    activationBorderColor: cfg.primaryBorderColor,
    pieSectionTextColor: dark ? background : '#0f172a',
    pieLegendTextColor: nodeText,
    pieTitleTextColor: nodeText,
    pieStrokeColor: background,
    pieOuterStrokeColor: background,
    pieOpacity: '1',
  };
  for (const [key, value] of Object.entries(derived)) {
    if (themeVariables[key] === undefined) themeVariables[key] = value;
  }

  return {
    startOnLoad: false,
    look: cfg.look,
    theme: 'base',
    themeVariables,
    flowchart,
  };
}

/**
 * 把 init 指令注入到 mermaid 源码前。
 * mermaid 的 %%{init:...}%% 最稳的形式是单行 JSON（不是多行 YAML），
 * 否则解析器在遇到嵌套/引号时很容易报 "No diagram type detected"。
 */
export function injectInit(code: string, cfg: UiConfig): string {
  const conf = buildMermaidConfig(cfg);
  // 用 JSON 单行形式，mermaid 官方明确支持这种写法
  const json = JSON.stringify(conf);
  const stripped = stripInit(code);
  return `%%{init: ${json}}%%\n${stripped}`;
}

/** injectInit 在源码前额外插入的行数，供错误行号映射使用 */
export const INJECTED_INIT_LINES = 1;

/**
 * 把 mermaid 渲染结果里的行号映射回用户源码行号。
 * injectInit 总是在最前面加一行 init 指令；用户自带的 init 指令会被清成
 * 等量空行（保留换行数），所以两者之间只差这固定的一行。
 */
export function mapRenderedLineToSource(line: number): number {
  return Math.max(1, line - INJECTED_INIT_LINES);
}

function stripInit(code: string): string {
  // 匹配 %%{init: ...}%% 直到 %% 结束（可能跨行），替换为仅保留换行数的空白，
  // 这样既清掉用户的 init，又不会让后续源码的行号发生偏移。
  return code.replace(/%%\{init:[\s\S]*?\}%%/g, (m) => m.replace(/[^\n]/g, ''));
}
