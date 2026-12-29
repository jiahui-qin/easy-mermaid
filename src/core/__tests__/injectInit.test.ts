import { describe, expect, it } from 'vitest';
import { buildMermaidConfig, injectInit, mapRenderedLineToSource, _testables } from '../injectInit';
import { defaultUiConfig } from '../presets';
import type { UiConfig } from '../../types';

const cfg = (): UiConfig => ({ ...defaultUiConfig, extraThemeVariables: {} });

describe('sanitizeFontStack', () => {
  const { sanitizeFontStack } = _testables;

  it('丢弃含连字符的 generic family（mermaid init 消毒白名单不含 -）', () => {
    expect(sanitizeFontStack('"PingFang SC", Arial, sans-serif')).toBe(
      '"PingFang SC", Arial'
    );
  });

  it('含连字符的条目被丢弃，合法条目保留', () => {
    expect(sanitizeFontStack('sans-serif, monospace')).toBe('monospace');
    expect(sanitizeFontStack('sans-serif')).toBe('Arial');
  });

  it('空串回退 Arial', () => {
    expect(sanitizeFontStack('')).toBe('Arial');
  });

  it('单引号统一成双引号', () => {
    expect(sanitizeFontStack("'Comic Sans MS', Arial")).toBe('"Comic Sans MS", Arial');
  });

  it('合法字符（# % 数字 字母 逗号 分号 空格 括号）全部保留', () => {
    expect(sanitizeFontStack('Arial, "Noto Sans SC"')).toBe('Arial, "Noto Sans SC"');
  });
});

describe('buildMermaidConfig', () => {
  it('base 路径：theme=base + themeVariables + flowchart', () => {
    const c = cfg();
    const conf = buildMermaidConfig(c) as Record<string, any>;
    expect(conf.theme).toBe('base');
    expect(conf.themeVariables.primaryColor).toBe(c.primaryColor);
    expect(conf.flowchart.defaultRenderer).toBe(c.renderer);
    expect(conf.flowchart.curve).toBe(c.curve);
    expect(conf.flowchart.htmlLabels).toBe(true);
  });

  it('default 路径：theme=default 且完全不传 themeVariables（GitHub 保真）', () => {
    const conf = buildMermaidConfig({ ...cfg(), mermaidTheme: 'default' }) as Record<
      string,
      any
    >;
    expect(conf.theme).toBe('default');
    expect(conf.themeVariables).toBeUndefined();
  });

  it('extraThemeVariables 覆盖内置 themeVariables 键', () => {
    const conf = buildMermaidConfig({
      ...cfg(),
      extraThemeVariables: { primaryColor: '# overridden' },
    }) as Record<string, any>;
    expect(conf.themeVariables.primaryColor).toBe('# overridden');
  });

  it('look 透传到 Mermaid 根级配置（flowchart.look 不会真正启用手绘）', () => {
    const conf = buildMermaidConfig({ ...cfg(), look: 'handDrawn' }) as Record<
      string,
      any
    >;
    expect(conf.look).toBe('handDrawn');
    expect(conf.flowchart.look).toBeUndefined();
  });

  it('暗色主题换 primaryTextColor / clusterBorder', () => {
    const light = buildMermaidConfig({ ...cfg(), theme: 'light' }) as Record<string, any>;
    const dark = buildMermaidConfig({ ...cfg(), theme: 'dark' }) as Record<string, any>;
    expect(light.themeVariables.primaryTextColor).not.toBe(dark.themeVariables.primaryTextColor);
    expect(light.themeVariables.clusterBorder).not.toBe(dark.themeVariables.clusterBorder);
  });
});

describe('buildMermaidConfig 变量归属', () => {
  it('面板的 primaryColor / primaryBorderColor 始终驱动 mainBkg / nodeBorder，不被旧的高级键覆盖', () => {
    const conf = buildMermaidConfig({
      ...cfg(),
      primaryColor: '#123456',
      primaryBorderColor: '#654321',
      extraThemeVariables: { mainBkg: '#000000', nodeBorder: '#ffffff' },
    }) as Record<string, any>;
    expect(conf.themeVariables.mainBkg).toBe('#123456');
    expect(conf.themeVariables.nodeBorder).toBe('#654321');
  });

  it('跨图表类型都有派生或覆盖色：时序、甘特、饼图不会裸露 mermaid 默认色', () => {
    const conf = buildMermaidConfig({
      ...cfg(),
      extraThemeVariables: { noteBkgColor: '#111111', pie1: '#222222', pieSectionTextColor: '#ffffff' },
    }) as Record<string, any>;
    const tv = conf.themeVariables;
    expect(tv.actorBkg).toBe(cfg().primaryColor);
    expect(tv.actorTextColor).toBeTruthy();
    expect(tv.signalColor).toBe(cfg().lineColor);
    expect(tv.noteBkgColor).toBe('#111111');
    expect(tv.pie1).toBe('#222222');
    expect(tv.pieSectionTextColor).toBe('#ffffff');
    expect(typeof tv.pieLegendTextColor).toBe('string');
    expect(typeof tv.doneTaskBkgColor).toBe('string');
    expect(typeof tv.critBorderColor).toBe('string');
    expect(typeof tv.activationBkgColor).toBe('string');
  });
});

describe('injectInit', () => {
  it('把单行 JSON init 指令注入到源码前', () => {
    const out = injectInit('graph TB\n  A --> B\n', cfg());
    expect(out).toMatch(/^%%\{init: \{.*\}\}%%\ngraph TB/);
  });

  it('剥掉源码里已有的 init 指令（含跨行 YAML 形式）', () => {
    const code = '%%{init: {"theme": "dark"}}%%\ngraph TB\n  A --> B\n';
    const out = injectInit(code, cfg());
    // 只保留我们注入的这一份
    expect(out.match(/%%\{init/g)?.length).toBe(1);
    expect(out).not.toContain('"theme": "dark"');
  });

  it('注入的 JSON 可被 JSON.parse 还原（mermaid 解析前提）', () => {
    const out = injectInit('graph TB\n  A["中 文"] --> B\n', cfg());
    const m = /%%\{init: (.*)\}%%/.exec(out);
    expect(m).not.toBeNull();
    expect(() => JSON.parse(m![1])).not.toThrow();
  });

  it('剥掉用户自带的 init 指令时保留换行数，不改变源码行号', () => {
    const code = '%%{init: {"theme": "dark"}}%%\ngraph TB\n  A --> B\n';
    const out = injectInit(code, cfg());
    const lines = out.split('\n');
    // 第 1 行是工具注入的 init，第 2 行是被清空的用户 init 行，第 3 行才是 graph TB
    expect(lines[2]).toBe('graph TB');
    expect(out).toMatch(/^%%\{init: \{.*\}\}%%\n\s*\ngraph TB/);
  });

  it('渲染行号映射回用户源码行号（减去注入的 1 行）', () => {
    expect(mapRenderedLineToSource(3)).toBe(2);
    expect(mapRenderedLineToSource(2)).toBe(1);
    expect(mapRenderedLineToSource(1)).toBe(1);
  });
});
