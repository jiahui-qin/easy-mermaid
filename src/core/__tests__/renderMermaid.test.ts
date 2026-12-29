import { describe, expect, it } from 'vitest';
import { applyDirection, _testables } from '../renderMermaid';
import { defaultUiConfig, getPreset } from '../presets';

describe('applyDirection', () => {
  it('改写 graph TB → graph LR', () => {
    expect(applyDirection('graph TB\n  A --> B\n', 'LR')).toBe('graph LR\n  A --> B\n');
  });

  it('改写 flowchart 首行，保留其余内容', () => {
    expect(applyDirection('flowchart TD\n  A --> B\n', 'BT')).toBe(
      'flowchart BT\n  A --> B\n'
    );
  });

  it('首行无方向时补上', () => {
    expect(applyDirection('graph\n  A --> B\n', 'RL')).toBe('graph RL\n  A --> B\n');
  });

  it('小写方向（td/tb/lr）也能匹配并替换', () => {
    expect(applyDirection('graph td\n  A --> B\n', 'TB')).toBe('graph TB\n  A --> B\n');
  });

  it('非 flowchart 源码（sequenceDiagram 等）原样返回', () => {
    const code = 'sequenceDiagram\n  A->>B: hi\n';
    expect(applyDirection(code, 'LR')).toBe(code);
  });

  it('首行不是图声明（比如以注释开头）原样返回', () => {
    const code = '%% comment\ngraph TB\n  A --> B\n';
    expect(applyDirection(code, 'LR')).toBe(code);
  });
});

describe('Whiteboard SVG 润色', () => {
  it('点阵直接写进 SVG，Rough 外框加粗且不误伤隐形连线', () => {
    const cfg = { ...defaultUiConfig, ...getPreset('whiteboard').cfg };
    const out = _testables.polishSvg('<svg viewBox="0 0 100 100"></svg>', cfg);
    expect(out).toContain('<pattern id="bm-dot-grid"');
    expect(out).toContain('fill="url(#bm-dot-grid)" pointer-events="none"');
    expect(out).toContain('stroke-width:1.8px !important;');
    expect(out).toContain('.flowchart-link:not(.edge-thickness-invisible)');
  });

  it('默认背景 none 不附加点阵或笔触规则', () => {
    const out = _testables.polishSvg('<svg viewBox="0 0 100 100"></svg>', defaultUiConfig);
    expect(out).not.toContain('bm-dot-grid');
    expect(out).not.toContain('.rough-node .basic.label-container');
  });

  it('预设装饰 CSS 按 preset 从内置预设读取（cyberpunk 有霓虹辉光）', () => {
    const cfg = { ...defaultUiConfig, preset: 'cyberpunk' };
    const out = _testables.polishSvg('<svg viewBox="0 0 100 100"></svg>', cfg);
    expect(out).toContain('rgba(0,245,255,.45)');
  });

  it('clusterLabelColor 非法时回退安全默认色，不把注入字符写进 style', () => {
    const cfg = { ...defaultUiConfig, clusterLabelColor: 'red}</style><img src=x onerror=alert(1)>' };
    const out = _testables.polishSvg('<svg viewBox="0 0 100 100"></svg>', cfg);
    expect(out).not.toContain('onerror');
    expect(out).toContain('.cluster-label span{color:#475569 !important;}');
  });

  it('Classic / GitHub 使用 flat 模式：不注入通用投影与文字光晕', () => {
    const classic = { ...defaultUiConfig, ...getPreset('classic').cfg };
    const github = { ...defaultUiConfig, ...getPreset('github').cfg };
    const classicOut = _testables.polishSvg('<svg viewBox="0 0 100 100"></svg>', classic);
    const githubOut = _testables.polishSvg('<svg viewBox="0 0 100 100"></svg>', github);
    // classic 仍保留子图标题颜色覆盖，但没有润色层的投影与光晕
    expect(classicOut).toContain('.cluster-label span{color:#7a6f1f !important;}');
    expect(classicOut).not.toContain('text-shadow:0 0 3px');
    expect(classicOut).not.toContain('drop-shadow');
    expect(githubOut).not.toContain('text-shadow:0 0 3px');
    expect(githubOut).not.toContain('drop-shadow');
  });
});

describe('sanitizeCssColor', () => {
  it('只接受 hex / rgb(a) / hsl(a) / transparent', () => {
    const pick = (v: string | undefined) => _testables.sanitizeCssColor(v, '#fallback');
    expect(pick('#112233')).toBe('#112233');
    expect(pick('#abc')).toBe('#abc');
    expect(pick('rgba(0, 0, 0, 0.5)')).toBe('rgba(0, 0, 0, 0.5)');
    expect(pick('transparent')).toBe('transparent');
    expect(pick('red}</style>')).toBe('#fallback');
    expect(pick('expression(alert(1))')).toBe('#fallback');
    expect(pick(undefined)).toBe('#fallback');
  });
});
