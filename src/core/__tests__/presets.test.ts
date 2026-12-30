import { describe, expect, it } from 'vitest';
import {
  presets,
  getPreset,
  defaultUiConfig,
  resolvePresetCfg,
  presetSvgCss,
  isConfigModified,
} from '../presets';
import { configFields } from '../configSchema';
import { en } from '../../i18n/en';
import { zhCN } from '../../i18n/zh-CN';

describe('presets 完整性', () => {
  it('共 13 个预设且 id 唯一', () => {
    expect(presets).toHaveLength(13);
    const ids = presets.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('每个预设的 nameKey / descKey 在两份 i18n 字典里都能解析到文案', () => {
    const resolve = (obj: unknown, path: string): unknown =>
      path.split('.').reduce<unknown>((acc, k) => (acc as any)?.[k], obj);
    for (const p of presets) {
      for (const key of [p.nameKey, p.descKey] as const) {
        expect(resolve(en, key), `en 缺 ${key}`).toBeTruthy();
        expect(resolve(zhCN, key), `zh-CN 缺 ${key}`).toBeTruthy();
      }
    }
  });

  it('每个预设的 cfg 至少覆盖核心渲染字段（保证点卡片即有完整观感）', () => {
    const required = [
      'preset',
      'mermaidTheme',
      'renderer',
      'curve',
      'nodeSpacing',
      'rankSpacing',
      'fontSize',
      'fontFamily',
      'primaryColor',
      'primaryBorderColor',
      'lineColor',
      'clusterBkg',
    ] as const;
    for (const p of presets) {
      for (const k of required) {
        expect(p.cfg[k], `${p.id} 缺 ${k}`).not.toBeUndefined();
      }
    }
  });

  it('cfg.preset 与预设 id 一致（active 卡片高亮依赖这个）', () => {
    for (const p of presets) {
      expect(p.cfg.preset).toBe(p.id);
    }
  });

  it('whiteboard 使用中文无衬线字体和 Mermaid 原生手绘渲染', () => {
    expect(getPreset('whiteboard').cfg).toMatchObject({
      preset: 'whiteboard',
      look: 'handDrawn',
      theme: 'light',
      backgroundPattern: 'dots',
      handDrawnStrokeWidth: 1.8,
      fontFamily: expect.stringContaining('BM Whiteboard Hand'),
      extraThemeVariables: expect.objectContaining({ background: 'transparent' }),
    });
  });

  it('getPreset 未知 id 回退到 modern', () => {
    expect(getPreset('nonexistent').id).toBe('modern');
  });

  it('defaultUiConfig.preset 指向第一个预设', () => {
    expect(defaultUiConfig.preset).toBe(presets[0].id);
  });
});

describe('configSchema 与 UiConfig 对齐', () => {
  it('所有字段的 key 都是 UiConfig 的合法键', () => {
    for (const f of configFields) {
      expect(Object.keys(defaultUiConfig)).toContain(f.key);
    }
  });

  it('select 字段必带 options', () => {
    for (const f of configFields) {
      if (f.kind === 'select') {
        expect(f.options, `${f.key} 缺 options`).not.toBeUndefined();
        expect(f.options!.length).toBeGreaterThan(0);
      }
    }
  });

  it('select 字段的默认配置值必须在 options 里（表单才能正确回显）', () => {
    for (const f of configFields) {
      if (f.kind !== 'select') continue;
      const values = f.options!.map((o) => o.value);
      const current = String(defaultUiConfig[f.key as keyof typeof defaultUiConfig]);
      expect(values, `${f.key} 的默认值 ${current} 不在 options 里`).toContain(current);
    }
  });
});

describe('resolvePresetCfg / presetSvgCss / isConfigModified', () => {
  it('解析结果不再包含 svgCss 字段（装饰 CSS 只认内置预设）', () => {
    for (const p of presets) {
      const cfg = resolvePresetCfg(p.id);
      expect((cfg as unknown as Record<string, unknown>).svgCss).toBeUndefined();
      expect(cfg.preset).toBe(p.id);
    }
  });

  it('从 cyberpunk 切到 github 不残留上一个预设的 extraThemeVariables', () => {
    const cyber = resolvePresetCfg('cyberpunk');
    const github = resolvePresetCfg('github');
    expect(cyber.extraThemeVariables.background).toBe('#0a0118');
    expect(github.extraThemeVariables.background).toBe('#ffffff');
    expect(github.extraThemeVariables).not.toBe(cyber.extraThemeVariables);
  });

  it('classic 没有 extraThemeVariables 时解析为空对象，默认按钮值正确', () => {
    const classic = resolvePresetCfg('classic');
    expect(classic.extraThemeVariables).toEqual({});
    expect(classic.backgroundPattern).toBe('none');
    expect(classic.handDrawnStrokeWidth).toBe(1.3);
  });

  it('只有带装饰的预设返回 svgCss', () => {
    expect(presetSvgCss('cyberpunk')).toContain('rgba(255,0,170,.6)');
    expect(presetSvgCss('whiteboard')).toBe('');
    expect(presetSvgCss('github')).toBe('');
  });

  it('解析后的预设默认不算已自定义，改动任一字段后判定为已自定义', () => {
    const base = resolvePresetCfg('nord');
    expect(isConfigModified(base)).toBe(false);
    expect(isConfigModified({ ...base, primaryColor: '#123456' })).toBe(true);
    expect(
      isConfigModified({ ...base, extraThemeVariables: { ...base.extraThemeVariables, mainBkg: '#000000' } })
    ).toBe(true);
  });

  it('extraThemeVariables 键顺序不同不误判为已修改', () => {
    const base = resolvePresetCfg('nord');
    const entries = Object.entries(base.extraThemeVariables).reverse();
    const reordered = Object.fromEntries(entries);
    expect(isConfigModified({ ...base, extraThemeVariables: reordered })).toBe(false);
  });
});

describe('预设体系质量门槛', () => {
  it('base 预设不再重复定义 mainBkg / nodeBorder，避免覆盖面板主色控件', () => {
    for (const p of presets) {
      if (p.cfg.mermaidTheme === 'default') continue;
      const extra = (p.cfg.extraThemeVariables ?? {}) as Record<string, unknown>;
      expect(extra.mainBkg, p.id + ' 不应覆盖 mainBkg').toBeUndefined();
      expect(extra.nodeBorder, p.id + ' 不应覆盖 nodeBorder').toBeUndefined();
    }
  });

  it('每套 base 预设都给时序/甘特/饼图备好辅助色，并覆盖 pie1..pie12', () => {
    for (const p of presets) {
      if (p.cfg.mermaidTheme === 'default') continue;
      const extra = (p.cfg.extraThemeVariables ?? {}) as Record<string, unknown>;
      for (const key of [
        'noteBkgColor',
        'noteBorderColor',
        'noteTextColor',
        'activationBkgColor',
        'activationBorderColor',
        'doneTaskBkgColor',
        'critBkgColor',
        'gridColor',
        'pieSectionTextColor',
      ]) {
        expect(typeof extra[key], p.id + ' 缺 ' + key).toBe('string');
      }
      for (let i = 1; i <= 12; i++) {
        expect(typeof extra['pie' + i], p.id + ' 缺 pie' + i).toBe('string');
      }
    }
  });
});
