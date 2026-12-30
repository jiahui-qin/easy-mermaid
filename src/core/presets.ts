import type { Preset, UiConfig } from '../types';
import { SKETCH_HAND_FONT, WHITEBOARD_HAND_FONT } from './fontNames';

/** 拉丁字形优先、中文回退到苹方/雅黑：避免英文与数字被中文字体的拉丁字形拖累 */
export const FONT_STACK =
  '"Segoe UI", "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif';
export const MONO_STACK = '"SF Mono", "Cascadia Code", "Fira Code", Consolas, monospace';
/**
 * 手绘风：自托管 Kalam（SIL OFL）保证跨平台同一笔触；
 * 中文回退到楷体（KaiTi / STKaiti / Kaiti SC），避免退成板正的黑体。
 */
export const HAND_FONT_STACK =
  `"${SKETCH_HAND_FONT}", "Segoe Print", "Bradley Hand", "Marker Felt", "KaiTi", "STKaiti", "Kaiti SC", "BiauKai", "AR PL UKai CN", "Noto Serif CJK SC", cursive`;

/** 手绘白板：自托管 Patrick Hand 做记号笔手写体，中文同样回退楷体 */
export const WHITEBOARD_FONT_STACK =
  `"${WHITEBOARD_HAND_FONT}", "Segoe Print", "Chalkboard SE", "Comic Sans MS", "KaiTi", "STKaiti", "Kaiti SC", "BiauKai", "AR PL UKai CN", "Noto Serif CJK SC", cursive`;
/** GitHub 的系统字体栈（-apple-system 含连字符会被 mermaid 指令消毒吞掉，用 BlinkMacSystemFont 等价替代） */
export const GITHUB_FONT_STACK =
  'BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, "PingFang SC", "Microsoft YaHei", sans-serif';

interface AuxOptions {
  /** 图表画布背景（饼图切片描边用） */
  bg: string;
  /** [填充, 描边, 文字] */
  note: [string, string, string];
  /** 激活条 [填充, 描边] */
  activation: [string, string];
  /** 已完成任务 [填充, 描边] */
  done: [string, string];
  /** 关键任务 [填充, 描边] */
  crit: [string, string];
  grid: string;
  /** [主分组, 交替分组, 次分组] */
  sections: [string, string, string];
  /** 进行中任务 [填充, 描边] */
  active: [string, string];
  today: string;
  pie: string[];
  pieText: string;
}

/**
 * 非流程图类型（时序/状态/甘特/饼图）的补充主题变量。
 * 这些图大量使用独立变量名，mermaid 默认值会露出黄色便签、浅灰任务条和近白饼图切片，
 * 所以每套预设显式给出一小组协调过的辅助色，流程图之外也能保持同一套气质。
 */
function diagramAux(o: AuxOptions): Record<string, unknown> {
  const vars: Record<string, unknown> = {
    noteBkgColor: o.note[0],
    noteBorderColor: o.note[1],
    noteTextColor: o.note[2],
    activationBkgColor: o.activation[0],
    activationBorderColor: o.activation[1],
    doneTaskBkgColor: o.done[0],
    doneTaskBorderColor: o.done[1],
    critBkgColor: o.crit[0],
    critBorderColor: o.crit[1],
    gridColor: o.grid,
    sectionBkgColor: o.sections[0],
    altSectionBkgColor: o.sections[1],
    sectionBkgColor2: o.sections[2],
    activeTaskBkgColor: o.active[0],
    activeTaskBorderColor: o.active[1],
    todayLineColor: o.today,
    pieSectionTextColor: o.pieText,
    pieStrokeColor: o.bg,
    pieOuterStrokeColor: o.bg,
    pieOpacity: '1',
  };
  for (let i = 0; i < 12; i++) {
    vars[`pie${i + 1}`] = o.pie[i % o.pie.length];
  }
  return vars;
}

export const defaultUiConfig: UiConfig = {
  preset: 'modern',
  mermaidTheme: 'base',
  renderer: 'elk',
  look: 'classic',
  curve: 'linear',
  direction: 'TB',
  nodeSpacing: 50,
  rankSpacing: 72,
  padding: 18,
  radius: 6,
  fontSize: 14,
  fontFamily: FONT_STACK,
  primaryColor: '#ffffff',
  primaryBorderColor: '#8fa3bd',
  lineColor: '#7f90a8',
  clusterBkg: '#f8fafc',
  clusterLabelColor: '#475569',
  backgroundPattern: 'none',
  handDrawnStrokeWidth: 1.3,
  autoAlignSubgraphs: true,
  theme: 'light',
  extraThemeVariables: {},
};

export const presets: Preset[] = [
  // ===== 现代：干净的白色卡片 + 冷灰描边，Notion / Linear 风格 =====
  // 设计要点：把蓝色从"所有描边"收回到强调位——卡片底白、描边用冷灰蓝，
  // 子图用极浅面板 + 可见边框分层，连线加深到可印刷的对比度。
  {
    id: 'modern',
    nameKey: 'presets.modern.name',
    descKey: 'presets.modern.desc',
    cfg: {
      preset: 'modern',
      theme: 'light',
      mermaidTheme: 'base',
      renderer: 'elk',
      look: 'classic',
      curve: 'linear',
      nodeSpacing: 50,
      rankSpacing: 72,
      padding: 18,
      radius: 6,
      fontSize: 14,
      fontFamily: FONT_STACK,
      primaryColor: '#ffffff',
      primaryBorderColor: '#8fa3bd',
      lineColor: '#7f90a8',
      clusterBkg: '#f8fafc',
      clusterLabelColor: '#475569',
      svgCss:
        '.node > :is(rect,polygon,circle,ellipse,path):not([filter]){filter:drop-shadow(0 1px 3px rgba(15,23,42,.12)) !important;}',
      extraThemeVariables: {
        secondBkg: '#eef4ff',
        tertiaryColor: '#f1f5f9',
        edgeLabelBackground: '#ffffff',
        clusterBorder: '#c5d0e1',
        textColor: '#1e293b',
        nodeTextColor: '#1e293b',
        primaryTextColor: '#1e293b',
        background: '#ffffff',
        ...diagramAux({
          bg: '#ffffff',
          note: ['#fff8e1', '#f5d08a', '#7c4a03'],
          activation: ['#dbeafe', '#7fa8e8'],
          done: ['#eef2f7', '#9aa8bb'],
          crit: ['#fee2e2', '#ef4444'],
          grid: '#e2e8f0',
          sections: ['#f8fafc', '#ffffff', '#eef4ff'],
          active: ['#dbeafe', '#3b82f6'],
          today: '#2563eb',
          pie: ['#2563eb', '#4338ca', '#6d28d9', '#0e7490', '#0f766e', '#15803d', '#b45309', '#be123c'],
          pieText: '#ffffff',
        }),
      },
    },
  },

  // ===== GitHub：Primer 灰阶，扁平无投影，复刻 GitHub 的克制观感 =====
  {
    id: 'github',
    nameKey: 'presets.github.name',
    descKey: 'presets.github.desc',
    cfg: {
      preset: 'github',
      theme: 'light',
      mermaidTheme: 'base',
      renderer: 'dagre',
      look: 'classic',
      curve: 'basis',
      nodeSpacing: 50,
      rankSpacing: 50,
      padding: 15,
      radius: 0,
      fontSize: 14,
      fontFamily: GITHUB_FONT_STACK,
      primaryColor: '#ffffff',
      primaryBorderColor: '#d0d7de',
      lineColor: '#57606a',
      clusterBkg: '#f6f8fa',
      clusterLabelColor: '#57606a',
      polish: 'flat',
      extraThemeVariables: {
        secondBkg: '#f6f8fa',
        tertiaryColor: '#f6f8fa',
        edgeLabelBackground: '#f6f8fa',
        clusterBorder: '#d0d7de',
        textColor: '#1f2328',
        nodeTextColor: '#1f2328',
        primaryTextColor: '#1f2328',
        background: '#ffffff',
        ...diagramAux({
          bg: '#ffffff',
          note: ['#fff8c5', '#d4a72c', '#24292f'],
          activation: ['#ddf4ff', '#54aeff'],
          done: ['#eaeef2', '#8c959f'],
          crit: ['#ffebe9', '#ff8182'],
          grid: '#d0d7de',
          sections: ['#f6f8fa', '#ffffff', '#eaeef2'],
          active: ['#ddf4ff', '#0969da'],
          today: '#0969da',
          pie: ['#0969da', '#8250df', '#1a7f37', '#9a6700', '#cf222e', '#bf3989', '#0a7ea4', '#6e7781'],
          pieText: '#ffffff',
        }),
      },
    },
  },

  // ===== 经典：Mermaid 原生默认主题，原汁原味保真，不加任何润色层 =====
  {
    id: 'classic',
    nameKey: 'presets.classic.name',
    descKey: 'presets.classic.desc',
    cfg: {
      preset: 'classic',
      theme: 'light',
      mermaidTheme: 'default',
      renderer: 'dagre',
      look: 'classic',
      curve: 'basis',
      nodeSpacing: 50,
      rankSpacing: 50,
      padding: 15,
      radius: 5,
      fontSize: 16,
      fontFamily: '"trebuchet ms", verdana, arial, sans-serif',
      primaryColor: '#ECECFF',
      primaryBorderColor: '#9370DB',
      lineColor: '#333333',
      clusterBkg: '#ffffde',
      clusterLabelColor: '#7a6f1f',
      polish: 'flat',
    },
  },

  // ===== 暗色：VS Code Dark+ 灰阶，扁平而清晰的编辑器质感 =====
  {
    id: 'dark',
    nameKey: 'presets.dark.name',
    descKey: 'presets.dark.desc',
    cfg: {
      preset: 'dark',
      mermaidTheme: 'base',
      renderer: 'elk',
      look: 'classic',
      curve: 'linear',
      theme: 'dark',
      nodeSpacing: 50,
      rankSpacing: 70,
      padding: 16,
      radius: 4,
      fontSize: 14,
      fontFamily: FONT_STACK,
      primaryColor: '#252526',
      primaryBorderColor: '#5a5a5a',
      lineColor: '#8a8a8a',
      clusterBkg: '#181818',
      clusterLabelColor: '#9aa5b1',
      extraThemeVariables: {
        secondBkg: '#2d2d30',
        tertiaryColor: '#1e1e1e',
        edgeLabelBackground: '#252526',
        clusterBorder: '#3c3c3c',
        textColor: '#cccccc',
        nodeTextColor: '#cccccc',
        primaryTextColor: '#cccccc',
        background: '#1e1e1e',
        ...diagramAux({
          bg: '#1e1e1e',
          note: ['#2d2d30', '#5a5a5a', '#d4d4d4'],
          activation: ['#33373d', '#569cd6'],
          done: ['#2a2d2e', '#555555'],
          crit: ['#4b1818', '#f48771'],
          grid: '#3c3c3c',
          sections: ['#252526', '#1e1e1e', '#2d2d30'],
          active: ['#264f78', '#569cd6'],
          today: '#569cd6',
          pie: ['#4fc1ff', '#c586c0', '#4ec9b0', '#dcdcaa', '#ce9178', '#9cdcfe', '#d16969', '#b5cea8'],
          pieText: '#1e1e1e',
        }),
      },
    },
  },

  // ===== 手绘风：rough.js 真实抖动，暖纸棕墨的 Excalidraw 质感 =====
  {
    id: 'sketch',
    nameKey: 'presets.sketch.name',
    descKey: 'presets.sketch.desc',
    cfg: {
      preset: 'sketch',
      theme: 'light',
      mermaidTheme: 'base',
      renderer: 'dagre',
      look: 'handDrawn',
      curve: 'basis',
      nodeSpacing: 55,
      rankSpacing: 55,
      padding: 14,
      radius: 0,
      fontSize: 17,
      fontFamily: HAND_FONT_STACK,
      primaryColor: '#fef9ef',
      primaryBorderColor: '#b5854e',
      lineColor: '#93612f',
      clusterBkg: '#fff8e1',
      clusterLabelColor: '#7a5a4d',
      handDrawnStrokeWidth: 1.6,
      extraThemeVariables: {
        secondBkg: '#fff3cd',
        tertiaryColor: '#fffbeb',
        edgeLabelBackground: '#fef9ef',
        clusterBorder: '#d4a574',
        textColor: '#4e342e',
        nodeTextColor: '#4e342e',
        primaryTextColor: '#4e342e',
        background: '#fffdf5',
        ...diagramAux({
          bg: '#fffdf5',
          note: ['#fff3cd', '#d4a574', '#4e342e'],
          activation: ['#f6e3c3', '#b5854e'],
          done: ['#efe6d5', '#a1887f'],
          crit: ['#fde2d8', '#c0694a'],
          grid: '#e6d8b8',
          sections: ['#fff8e1', '#fffdf5', '#fef9ef'],
          active: ['#f6e3c3', '#b5854e'],
          today: '#c0694a',
          pie: ['#9c5b2e', '#7f5c14', '#6d4c41', '#4f6b4f', '#566785', '#8a3d59', '#75591f', '#5a4a6c'],
          pieText: '#ffffff',
        }),
      },
    },
  },

  // ===== 动漫风：樱粉、玫瑰描边、柔光，少女漫的轻盈感 =====
  {
    id: 'anime',
    nameKey: 'presets.anime.name',
    descKey: 'presets.anime.desc',
    cfg: {
      preset: 'anime',
      theme: 'light',
      mermaidTheme: 'base',
      renderer: 'dagre',
      look: 'classic',
      curve: 'cardinal',
      nodeSpacing: 50,
      rankSpacing: 60,
      padding: 14,
      radius: 8,
      fontSize: 15,
      fontFamily:
        '"Hiragino Maru Gothic ProN", "Hiragino Maru Gothic Pro", "M PLUS Rounded 1c", "Yu Gothic UI", "Noto Sans JP", "Noto Sans SC", sans-serif',
      primaryColor: '#ffeef4',
      primaryBorderColor: '#d96290',
      lineColor: '#d96290',
      clusterBkg: '#fdf3f8',
      clusterLabelColor: '#994565',
      svgCss:
        '.node > :is(rect,polygon,circle,ellipse,path):not([filter]){filter:drop-shadow(0 2px 5px rgba(233,120,160,.25)) !important;}' +
        '.cluster rect{filter:drop-shadow(0 2px 6px rgba(233,120,160,.15)) !important;}',
      extraThemeVariables: {
        secondBkg: '#fbe0ea',
        tertiaryColor: '#f5e9f7',
        edgeLabelBackground: '#fff5f8',
        clusterBorder: '#f29bbd',
        textColor: '#880e4f',
        nodeTextColor: '#880e4f',
        primaryTextColor: '#880e4f',
        background: '#fffafc',
        ...diagramAux({
          bg: '#fffafc',
          note: ['#fff0f6', '#f4a6c4', '#880e4f'],
          activation: ['#fbd0e0', '#d96290'],
          done: ['#f5e6ec', '#c9a3b3'],
          crit: ['#ffe0e0', '#e5484d'],
          grid: '#f3d6e2',
          sections: ['#fdf3f8', '#fffafc', '#ffeef4'],
          active: ['#fbd0e0', '#d96290'],
          today: '#d96290',
          pie: ['#ffd1e3', '#f7c4dd', '#e6c8ff', '#c9e2ff', '#ffe0b8', '#c8efe4', '#ffc9c9', '#ecd0ff'],
          pieText: '#5a1230',
        }),
      },
    },
  },

  // ===== 赛博朋克：霓虹青 / 洋红 / 紫，等宽体与深空画布 =====
  {
    id: 'cyberpunk',
    nameKey: 'presets.cyberpunk.name',
    descKey: 'presets.cyberpunk.desc',
    cfg: {
      preset: 'cyberpunk',
      mermaidTheme: 'base',
      renderer: 'elk',
      look: 'classic',
      curve: 'linear',
      theme: 'dark',
      nodeSpacing: 50,
      rankSpacing: 65,
      padding: 18,
      radius: 4,
      fontSize: 14,
      fontFamily: MONO_STACK,
      primaryColor: '#0d0221',
      primaryBorderColor: '#00f5ff',
      lineColor: '#ff00aa',
      clusterBkg: '#190a3a',
      clusterLabelColor: '#c084fc',
      svgCss:
        '.node > :is(rect,polygon,circle,ellipse,path):not([filter]){filter:drop-shadow(0 0 4px rgba(0,245,255,.45)) !important;}' +
        '.edgePath .path,.flowchart-link{filter:drop-shadow(0 0 3px rgba(255,0,170,.6)) !important;}' +
        '.edgeLabel p{text-shadow:0 0 4px rgba(255,0,170,.8),0 0 8px rgba(0,245,255,.35) !important;}' +
        '.cluster rect{filter:drop-shadow(0 0 5px rgba(123,44,191,.4)) !important;}',
      extraThemeVariables: {
        secondBkg: '#2a0a4a',
        tertiaryColor: '#1a0533',
        edgeLabelBackground: '#0d0221',
        clusterBorder: '#7b2cbf',
        textColor: '#e0aaff',
        nodeTextColor: '#e0aaff',
        primaryTextColor: '#e0aaff',
        background: '#0a0118',
        ...diagramAux({
          bg: '#0a0118',
          note: ['#1d0b3f', '#ff4db8', '#e0aaff'],
          activation: ['#2a0a4a', '#00f5ff'],
          done: ['#1a0f2e', '#5a3b8a'],
          crit: ['#3d0a2a', '#ff4db8'],
          grid: '#3a1d64',
          sections: ['#190a3a', '#0a0118', '#2a0a4a'],
          active: ['#2a0a4a', '#00f5ff'],
          today: '#ff4db8',
          pie: ['#00f5ff', '#ff4db8', '#c084fc', '#fde047', '#38bdf8', '#ff7eb6', '#34d399', '#a78bfa'],
          pieText: '#0a0118',
        }),
      },
    },
  },

  // ===== Tokyo Night：深靛夜色 + 语法蓝强调，结构线要够清晰 =====
  {
    id: 'tokyo-night',
    nameKey: 'presets.tokyo-night.name',
    descKey: 'presets.tokyo-night.desc',
    cfg: {
      preset: 'tokyo-night',
      theme: 'dark',
      mermaidTheme: 'base',
      renderer: 'elk',
      look: 'classic',
      curve: 'linear',
      nodeSpacing: 50,
      rankSpacing: 70,
      padding: 16,
      radius: 6,
      fontSize: 14,
      fontFamily: FONT_STACK,
      primaryColor: '#24283b',
      primaryBorderColor: '#5b7ac9',
      lineColor: '#4d6bb5',
      clusterBkg: '#1a1b26',
      clusterLabelColor: '#7e8ab8',
      extraThemeVariables: {
        secondBkg: '#2f3549',
        tertiaryColor: '#1f2333',
        edgeLabelBackground: '#24283b',
        clusterBorder: '#414868',
        textColor: '#c0caf5',
        nodeTextColor: '#c0caf5',
        primaryTextColor: '#c0caf5',
        background: '#1a1b26',
        ...diagramAux({
          bg: '#1a1b26',
          note: ['#232741', '#e0af68', '#c0caf5'],
          activation: ['#2f3549', '#7aa2f7'],
          done: ['#1f2333', '#3d4460'],
          crit: ['#3a1f2e', '#f7768e'],
          grid: '#2e3450',
          sections: ['#1a1b26', '#1f2333', '#24283b'],
          active: ['#2f3549', '#7aa2f7'],
          today: '#e0af68',
          pie: ['#7aa2f7', '#bb9af7', '#7dcfff', '#9ece6a', '#e0af68', '#ff9e64', '#f7768e', '#73daca'],
          pieText: '#1a1b26',
        }),
      },
    },
  },

  // ===== Catppuccin Mocha：柔和粉彩暗色，淡紫要真正出现在结构上 =====
  {
    id: 'catppuccin',
    nameKey: 'presets.catppuccin.name',
    descKey: 'presets.catppuccin.desc',
    cfg: {
      preset: 'catppuccin',
      theme: 'dark',
      mermaidTheme: 'base',
      renderer: 'dagre',
      look: 'classic',
      curve: 'cardinal',
      nodeSpacing: 50,
      rankSpacing: 60,
      padding: 16,
      radius: 8,
      fontSize: 14,
      fontFamily: FONT_STACK,
      primaryColor: '#313244',
      primaryBorderColor: '#8c8fb8',
      lineColor: '#7f849c',
      clusterBkg: '#181825',
      clusterLabelColor: '#a6adc8',
      extraThemeVariables: {
        secondBkg: '#45475a',
        tertiaryColor: '#313244',
        edgeLabelBackground: '#1e1e2e',
        clusterBorder: '#45475a',
        textColor: '#cdd6f4',
        nodeTextColor: '#cdd6f4',
        primaryTextColor: '#cdd6f4',
        background: '#1e1e2e',
        ...diagramAux({
          bg: '#1e1e2e',
          note: ['#2d2b3f', '#f5c2e7', '#cdd6f4'],
          activation: ['#45475a', '#cba6f7'],
          done: ['#24273a', '#494d64'],
          crit: ['#3e2230', '#f38ba8'],
          grid: '#45475a',
          sections: ['#181825', '#1e1e2e', '#313244'],
          active: ['#45475a', '#cba6f7'],
          today: '#cba6f7',
          pie: ['#cba6f7', '#f5c2e7', '#89dceb', '#a6e3a1', '#f9e2af', '#fab387', '#f38ba8', '#b4befe'],
          pieText: '#1e1e2e',
        }),
      },
    },
  },

  // ===== Nord：北欧极简暗色，用冰川蓝把骨架从极夜里提出来 =====
  {
    id: 'nord',
    nameKey: 'presets.nord.name',
    descKey: 'presets.nord.desc',
    cfg: {
      preset: 'nord',
      theme: 'dark',
      mermaidTheme: 'base',
      renderer: 'elk',
      look: 'classic',
      curve: 'linear',
      nodeSpacing: 50,
      rankSpacing: 70,
      padding: 16,
      radius: 4,
      fontSize: 14,
      fontFamily: FONT_STACK,
      primaryColor: '#3b4252',
      primaryBorderColor: '#81a1c1',
      lineColor: '#81a1c1',
      clusterBkg: '#2e3440',
      clusterLabelColor: '#d8dee9',
      extraThemeVariables: {
        secondBkg: '#434c5e',
        tertiaryColor: '#3b4252',
        edgeLabelBackground: '#2e3440',
        clusterBorder: '#434c5e',
        textColor: '#d8dee9',
        nodeTextColor: '#d8dee9',
        primaryTextColor: '#d8dee9',
        background: '#272c36',
        ...diagramAux({
          bg: '#272c36',
          note: ['#3b4252', '#ebcb8b', '#eceff4'],
          activation: ['#434c5e', '#88c0d0'],
          done: ['#2e3440', '#4c566a'],
          crit: ['#3f2a35', '#d18a93'],
          grid: '#3b4252',
          sections: ['#2e3440', '#272c36', '#3b4252'],
          active: ['#434c5e', '#88c0d0'],
          today: '#ebcb8b',
          pie: ['#88c0d0', '#8fbcbb', '#ebcb8b', '#d08770', '#d18a93', '#b48ead', '#a3be8c', '#d8dee9'],
          pieText: '#272c36',
        }),
      },
    },
  },

  // ===== Dracula：深紫底 + 经典紫描边，保持高对比的米白正文 =====
  {
    id: 'dracula',
    nameKey: 'presets.dracula.name',
    descKey: 'presets.dracula.desc',
    cfg: {
      preset: 'dracula',
      theme: 'dark',
      mermaidTheme: 'base',
      renderer: 'dagre',
      look: 'classic',
      curve: 'basis',
      nodeSpacing: 50,
      rankSpacing: 55,
      padding: 16,
      radius: 4,
      fontSize: 14,
      fontFamily: FONT_STACK,
      primaryColor: '#44475a',
      primaryBorderColor: '#bd93f9',
      lineColor: '#6b78bd',
      clusterBkg: '#21222c',
      clusterLabelColor: '#bd93f9',
      extraThemeVariables: {
        secondBkg: '#44475a',
        tertiaryColor: '#343746',
        edgeLabelBackground: '#282a36',
        clusterBorder: '#44475a',
        textColor: '#f8f8f2',
        nodeTextColor: '#f8f8f2',
        primaryTextColor: '#f8f8f2',
        background: '#282a36',
        ...diagramAux({
          bg: '#282a36',
          note: ['#44475a', '#ff79c6', '#f8f8f2'],
          activation: ['#6272a4', '#bd93f9'],
          done: ['#343746', '#6272a4'],
          crit: ['#4a2333', '#ff5555'],
          grid: '#44475a',
          sections: ['#21222c', '#282a36', '#343746'],
          active: ['#44475a', '#bd93f9'],
          today: '#ff79c6',
          pie: ['#bd93f9', '#ff79c6', '#8be9fd', '#50fa7b', '#f1fa8c', '#ffb86c', '#ff6e6e', '#a4ffff'],
          pieText: '#282a36',
        }),
      },
    },
  },

  // ===== Solarized Light：米黄纸底，用 base02/base00 重新压实可读性 =====
  {
    id: 'solarized-light',
    nameKey: 'presets.solarized-light.name',
    descKey: 'presets.solarized-light.desc',
    cfg: {
      preset: 'solarized-light',
      theme: 'light',
      mermaidTheme: 'base',
      renderer: 'dagre',
      look: 'classic',
      curve: 'basis',
      nodeSpacing: 50,
      rankSpacing: 55,
      padding: 16,
      radius: 6,
      fontSize: 14,
      fontFamily: FONT_STACK,
      primaryColor: '#f4eedb',
      primaryBorderColor: '#657b83',
      lineColor: '#657b83',
      clusterBkg: '#fdf6e3',
      clusterLabelColor: '#586e75',
      extraThemeVariables: {
        secondBkg: '#eee8d5',
        tertiaryColor: '#f4eedb',
        edgeLabelBackground: '#fdf6e3',
        clusterBorder: '#839496',
        textColor: '#586e75',
        nodeTextColor: '#586e75',
        primaryTextColor: '#586e75',
        background: '#fdf6e3',
        ...diagramAux({
          bg: '#fdf6e3',
          note: ['#f4eedb', '#b58900', '#586e75'],
          activation: ['#e6dfc8', '#268bd2'],
          done: ['#e6dfc8', '#93a1a1'],
          crit: ['#f5d6cf', '#dc322f'],
          grid: '#d8cfb6',
          sections: ['#fdf6e3', '#f7f0dd', '#eee8d5'],
          active: ['#e6dfc8', '#268bd2'],
          today: '#268bd2',
          pie: ['#f5d5a8', '#f5c6b0', '#f5b8b0', '#f5b8d8', '#c8c8f0', '#b8d8f5', '#b8e8e0', '#d8e8a8'],
          pieText: '#073642',
        }),
      },
    },
  },

  // ===== 手绘白板：冷白纸面 + 深灰墨迹 + 克制的浅彩分组 + 轻点阵 =====
  {
    id: 'whiteboard',
    nameKey: 'presets.whiteboard.name',
    descKey: 'presets.whiteboard.desc',
    cfg: {
      preset: 'whiteboard',
      theme: 'light',
      mermaidTheme: 'base',
      renderer: 'dagre',
      look: 'handDrawn',
      curve: 'linear',
      nodeSpacing: 65,
      rankSpacing: 80,
      padding: 24,
      radius: 0,
      backgroundPattern: 'dots',
      handDrawnStrokeWidth: 1.8,
      fontSize: 17,
      fontFamily: WHITEBOARD_FONT_STACK,
      primaryColor: '#ffffff',
      primaryBorderColor: '#1f2937',
      lineColor: '#1f2937',
      clusterBkg: '#f8f6fc',
      clusterLabelColor: '#374151',
      extraThemeVariables: {
        secondBkg: '#fff7ed',
        tertiaryColor: '#ecfeff',
        edgeLabelBackground: '#ffffff',
        clusterBorder: '#d8c8f0',
        textColor: '#1f2937',
        nodeTextColor: '#1f2937',
        primaryTextColor: '#1f2937',
        background: 'transparent',
        ...diagramAux({
          bg: '#ffffff',
          note: ['#fff7ed', '#fdba74', '#7c2d12'],
          activation: ['#fef3c7', '#d97706'],
          done: ['#ece9e4', '#9ca3af'],
          crit: ['#fee2e2', '#ef4444'],
          grid: '#d1d5db',
          sections: ['#f8f6fc', '#ffffff', '#fafafa'],
          active: ['#fef3c7', '#d97706'],
          today: '#d97706',
          pie: ['#ffd6e0', '#d6ecff', '#d8f5e3', '#fff1c9', '#e8ddff', '#cff4f0', '#ffe0cc', '#e4f0c4'],
          pieText: '#1f2937',
        }),
      },
    },
  },
];

export function getPreset(id: string): Preset {
  return presets.find((p) => p.id === id) ?? presets[0];
}

const CONFIG_KEYS = Object.keys(defaultUiConfig) as (keyof UiConfig)[];

/**
 * 把预设解析成一份完整、无残留的 UiConfig：
 * 以 defaultUiConfig 打底，只覆盖预设声明的字段；svgCss / polish 属于预设资产，不放进用户配置。
 * 切换预设、恢复预设、读取本地草稿/分享链接都走这里，避免上一个预设的字段泄漏。
 */
export function resolvePresetCfg(id: string): UiConfig {
  const preset = getPreset(id);
  const resolved: UiConfig = { ...defaultUiConfig, preset: preset.id };
  const source = preset.cfg as unknown as Record<string, unknown>;
  // 只拷贝 UiConfig 已知字段（svgCss / polish 不进入用户配置）
  for (const key of CONFIG_KEYS) {
    const value = source[key as string];
    if (value === undefined) continue;
    (resolved as unknown as Record<string, unknown>)[key as string] =
      key === 'extraThemeVariables' && value && typeof value === 'object'
        ? { ...(value as Record<string, unknown>) }
        : value;
  }
  return resolved;
}

/** 预设级 SVG 装饰 CSS，只信任内置预设。 */
export function presetSvgCss(id: string): string {
  return getPreset(id).cfg.svgCss ?? '';
}

/** 当前配置是否已经偏离所选预设（用于“已自定义”标记与恢复预设按钮）。 */
export function isConfigModified(cfg: UiConfig): boolean {
  const base = resolvePresetCfg(cfg.preset);
  return CONFIG_KEYS.some((key) => {
    if (key === 'extraThemeVariables') {
      return stableStringify(cfg.extraThemeVariables) !== stableStringify(base.extraThemeVariables);
    }
    return cfg[key] !== base[key];
  });
}

/** 键顺序无关的浅层 JSON 序列化，避免仅调整键顺序就被误判为已修改。 */
function stableStringify(value: Record<string, unknown>): string {
  const entries = Object.keys(value ?? {})
    .sort()
    .map((k) => [k, value[k]]);
  return JSON.stringify(entries);
}
