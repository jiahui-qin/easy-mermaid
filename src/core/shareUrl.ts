import pako from 'pako';
import { defaultUiConfig, presets } from './presets';
import type { AppState, UiConfig } from '../types';

/** 分享 hash 与解码后源码的长度上限：防止压缩炸弹/超长输入卡死页面 */
const MAX_HASH_LENGTH = 200_000;
const MAX_CODE_LENGTH = 200_000;

/**
 * AppState JSON → deflate → base64url → #
 */
export function encodeState(state: AppState): string {
  const json = JSON.stringify(state);
  const deflated = pako.deflate(json);
  const b64 = uintToBase64Url(deflated);
  return `#${b64}`;
}

/**
 * 反序列化分享链接。cfg 只接受已知的 UiConfig 字段（按类型校验），
 * 未知字段/错误类型一律丢弃——location.hash 是任意外部输入，
 * 与 defaultState 浅合并后再进 mermaid 配置，不能盲目信任。
 */
export function decodeState(hash: string): AppState | null {
  try {
    const cleaned = hash.replace(/^#/, '');
    if (!cleaned || cleaned.length > MAX_HASH_LENGTH) return null;
    const bytes = base64UrlToUint(cleaned);
    const json = pako.inflate(bytes, { to: 'string' });
    const parsed = JSON.parse(json);
    if (
      parsed &&
      typeof parsed.code === 'string' &&
      parsed.code.length <= MAX_CODE_LENGTH
    ) {
      return { code: parsed.code, cfg: sanitizeCfg(parsed.cfg) };
    }
    return null;
  } catch {
    return null;
  }
}

const ENUM_VALUES: Record<string, readonly string[] | null> = {
  preset: null, // 单独按内置预设 id 白名单校验
  mermaidTheme: ['base', 'default'],
  renderer: ['dagre', 'elk'],
  look: ['classic', 'handDrawn'],
  curve: ['basis', 'linear', 'stepBefore', 'cardinal', 'monotoneX', 'bumpX'],
  direction: ['TB', 'LR', 'BT', 'RL'],
  theme: ['light', 'dark'],
  backgroundPattern: ['none', 'dots'],
};

const PRESET_IDS = new Set(presets.map((p) => p.id));
const COLOR_KEYS = new Set<CfgKey>([
  'primaryColor',
  'primaryBorderColor',
  'lineColor',
  'clusterBkg',
  'clusterLabelColor',
]);
/** 允许的 CSS 颜色语法：hex / rgb(a) / hsl(a) / transparent，杜绝跳出 <style> 的注入字符 */
const COLOR_RE =
  /^(#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|(?:rgb|rgba|hsl|hsla)\(\s*[0-9.%,\s/]+\)|transparent)$/i;
/** 字体栈：字母数字（含中文）、空格、逗号、引号、点、下划线、连字符 */
const FONT_RE = /^[\p{L}\p{N}\s,"'_.-]+$/u;
/** extraThemeVariables 的值：不允许 < > { } ; 反斜杠与换行 */
const THEME_VALUE_RE = /^[\p{L}\p{N}\s#%(),."'\-_/]+$/u;
const THEME_KEY_RE = /^[A-Za-z_$][\w$]*$/;

type CfgKey = keyof UiConfig;

export function isSafeColor(v: string): boolean {
  return v.length <= 64 && COLOR_RE.test(v.trim());
}

/**
 * 校验并规范化外部传入的 cfg（分享链接、本地草稿共用）。
 * 缺失字段回退 defaultUiConfig；未知字段丢弃。
 * 注意：svgCss 不属于 UiConfig，天然不会被接收——SVG 装饰只认内置预设。
 */
export function sanitizeCfg(raw: unknown): UiConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...defaultUiConfig };
  }
  const out: UiConfig = { ...defaultUiConfig };
  const input = raw as Record<string, unknown>;

  const num = (v: unknown): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? v : null;
  const str = (v: unknown, max = 500): string | null =>
    typeof v === 'string' && v.length <= max ? v : null;

  for (const key of Object.keys(defaultUiConfig) as CfgKey[]) {
    const v = input[key as string];
    if (v === undefined) continue;

    const enumVals = ENUM_VALUES[key as string];
    if (enumVals) {
      if (typeof v === 'string' && v.length <= 100 && enumVals.includes(v)) {
        (out[key] as unknown) = v;
      }
      continue;
    }

    if (key === 'preset') {
      if (typeof v === 'string' && PRESET_IDS.has(v)) out.preset = v;
      continue;
    }

    if (key === 'autoAlignSubgraphs') {
      if (typeof v === 'boolean') out.autoAlignSubgraphs = v;
      continue;
    }

    if (key === 'handDrawnStrokeWidth') {
      const n = num(v);
      if (n !== null && n >= 0.5 && n <= 4) out.handDrawnStrokeWidth = n;
      continue;
    }

    if (
      key === 'nodeSpacing' || key === 'rankSpacing' || key === 'padding' ||
      key === 'radius' || key === 'fontSize'
    ) {
      const n = num(v);
      if (n !== null && n >= 0 && n <= 1000) (out[key] as unknown) = n;
      continue;
    }

    if (key === 'extraThemeVariables') {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        // 只保留浅层字符串/数字/布尔值（themeVariables 的合法值类型）
        const clean: Record<string, unknown> = {};
        const entries = Object.entries(v as Record<string, unknown>).slice(0, 200);
        for (const [k, val] of entries) {
          if (!THEME_KEY_RE.test(k) || k.length > 100) continue;
          if (typeof val === 'string' && val.length <= 200 && THEME_VALUE_RE.test(val)) {
            clean[k] = val;
          } else if (typeof val === 'number' && Number.isFinite(val)) {
            clean[k] = val;
          } else if (typeof val === 'boolean') {
            clean[k] = val;
          }
        }
        out.extraThemeVariables = clean;
      }
      continue;
    }

    if (COLOR_KEYS.has(key)) {
      if (typeof v === 'string' && isSafeColor(v)) (out[key] as unknown) = v.trim();
      continue;
    }

    if (key === 'fontFamily') {
      const s = str(v, 200);
      if (s !== null && FONT_RE.test(s)) out.fontFamily = s;
      continue;
    }

    // 剩余字符串字段（当前为 clusterLabelColor 之外的少量扩展位）
    const s = str(v);
    if (s !== null) (out[key] as unknown) = s;
  }
  return out;
}

function uintToBase64Url(u8: Uint8Array): string {
  let s = '';
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  const b64 = btoa(s);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUint(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4);
  const s = atob(padded);
  const u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  return u8;
}
