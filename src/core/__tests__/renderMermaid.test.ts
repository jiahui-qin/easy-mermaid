import { describe, expect, it } from 'vitest';
import { applyDirection } from '../renderMermaid';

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
