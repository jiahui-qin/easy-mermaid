import { describe, expect, it } from 'vitest';
import { presets, resolvePresetCfg } from '../presets';
import { configFields } from '../configSchema';
import { en } from '../../i18n/en';
import { zhCN } from '../../i18n/zh-CN';
import type { TranslationKey } from '../../i18n/types';

function parseHex(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

function stringVar(extra: Record<string, unknown>, key: string): string | undefined {
  const v = extra[key];
  return typeof v === 'string' ? v : undefined;
}

describe('预设可读性门槛（WCAG 对比度）', () => {
  for (const p of presets) {
    it(p.id + '：节点文字 / 子图标题 / 连线 / 饼图文字均达到基线', () => {
      const cfg = resolvePresetCfg(p.id);
      const extra = cfg.extraThemeVariables;
      const native = cfg.mermaidTheme === 'default';
      const background =
        stringVar(extra, 'background') && stringVar(extra, 'background') !== 'transparent'
          ? (stringVar(extra, 'background') as string)
          : '#ffffff';
      // mermaid 流程图把节点/连线标签文字绑定在 primaryTextColor 上（不是 nodeTextColor）
      const nodeText = native
        ? '#333333'
        : stringVar(extra, 'primaryTextColor') ?? stringVar(extra, 'nodeTextColor') ?? '#000000';
      expect(
        contrast(nodeText, cfg.primaryColor),
        p.id + ' 节点文字对节点填充对比不足'
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(cfg.clusterLabelColor ?? '#000000', cfg.clusterBkg),
        p.id + ' 子图标题对子图底对比不足'
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(cfg.lineColor, background),
        p.id + ' 连线对画布对比不足'
      ).toBeGreaterThanOrEqual(3);

      if (!native) {
        const pieText = stringVar(extra, 'pieSectionTextColor');
        expect(pieText, p.id + ' 缺 pieSectionTextColor').toBeTruthy();
        for (let i = 1; i <= 8; i++) {
          const slice = stringVar(extra, 'pie' + i);
          expect(slice, p.id + ' 缺 pie' + i).toBeTruthy();
          expect(
            contrast(pieText as string, slice as string),
            p.id + ' 的 pie' + i + ' 文字对比不足'
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }
});

describe('预设名字与描述在两种语言中可解析', () => {
  const resolve = (tree: unknown, path: string): unknown =>
    path.split('.').reduce<unknown>((acc, k) => (acc as Record<string, unknown> | undefined)?.[k], tree);
  it('每个预设的 name/desc 都存在', () => {
    for (const p of presets) {
      for (const key of [p.nameKey, p.descKey] as Array<TranslationKey>) {
        expect(resolve(en, key)).toBeTruthy();
        expect(resolve(zhCN, key)).toBeTruthy();
      }
    }
  });
  it('每个表单字段的 label 文案都存在', () => {
    for (const f of configFields) {
      expect(resolve(en, f.labelKey)).toBeTruthy();
      expect(resolve(zhCN, f.labelKey)).toBeTruthy();
    }
  });
});
