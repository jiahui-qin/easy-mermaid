import pako from 'pako';
import { defaultUiConfig } from './presets';
import type { AppState, UiConfig } from '../types';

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
    if (!cleaned) return null;
    const bytes = base64UrlToUint(cleaned);
    const json = pako.inflate(bytes, { to: 'string' });
    const parsed = JSON.parse(json);
    if (parsed && typeof parsed.code === 'string') {
      return { code: parsed.code, cfg: sanitizeCfg(parsed.cfg) };
    }
    return null;
  } catch {
    return null;
  }
}

const ENUM_VALUES = {
  preset: null as unknown as string[] | null, // 自由字符串，只验类型
  mermaidTheme: ['base', 'default'],
  renderer: ['dagre', 'elk'],
  look: ['classic', 'handDrawn'],
  curve: ['basis', 'linear', 'stepBefore', 'cardinal', 'monotoneX', 'bumpX'],
  direction: ['TB', 'LR', 'BT', 'RL'],
  theme: ['light', 'dark'],
  backgroundPattern: ['none', 'dots'],
} as const;

type CfgKey = keyof UiConfig;

function sanitizeCfg(raw: unknown): UiConfig {
  if (!raw || typeof raw !== 'object') return { ...defaultUiConfig };
  const out: UiConfig = { ...defaultUiConfig };
  const input = raw as Record<string, unknown>;

  const num = (v: unknown): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? v : null;
  const str = (v: unknown): string | null =>
    typeof v === 'string' && v.length <= 500 ? v : null;

  for (const key of Object.keys(defaultUiConfig) as CfgKey[]) {
    const v = input[key as string];
    if (v === undefined) continue;
    const enumVals = (ENUM_VALUES as Record<string, readonly string[] | null>)[key];
    if (enumVals) {
      if (typeof v === 'string' && v.length <= 100 && (enumVals === null || enumVals.includes(v))) {
        (out[key] as unknown) = v;
      }
    } else if (key === 'autoAlignSubgraphs') {
      if (typeof v === 'boolean') out.autoAlignSubgraphs = v;
    } else if (key === 'handDrawnStrokeWidth') {
      const n = num(v);
      if (n !== null && n >= 0.5 && n <= 4) out.handDrawnStrokeWidth = n;
    } else if (
      key === 'nodeSpacing' || key === 'rankSpacing' || key === 'padding' ||
      key === 'radius' || key === 'fontSize'
    ) {
      const n = num(v);
      if (n !== null && n >= 0 && n <= 1000) (out[key] as unknown) = n;
    } else if (key === 'extraThemeVariables') {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        // 只保留浅层字符串/数字/布尔值（themeVariables 的合法值类型）
        const clean: Record<string, unknown> = {};
        for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
          if (typeof val === 'string' && val.length <= 200) clean[k] = val;
          else if (typeof val === 'number' && Number.isFinite(val)) clean[k] = val;
          else if (typeof val === 'boolean') clean[k] = val;
        }
        out.extraThemeVariables = clean;
      }
    } else {
      // 剩余的字符串字段（fontFamily / 颜色 / clusterLabelColor / svgCss / preset）
      const s = str(v);
      if (s !== null) (out[key] as unknown) = s;
    }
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
