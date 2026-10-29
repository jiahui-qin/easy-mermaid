import { describe, expect, it } from 'vitest';
import { autoAlignSubgraphs } from '../autoAlign';

describe('autoAlignSubgraphs', () => {
  it('少于 2 个 subgraph 时原样返回', () => {
    const code = 'graph TB\n  A --> B\n';
    expect(autoAlignSubgraphs(code)).toBe(code);
  });

  it('单个 subgraph 原样返回', () => {
    const code = 'graph TB\n  subgraph S1\n    A --> B\n  end\n';
    expect(autoAlignSubgraphs(code)).toBe(code);
  });

  it('两个无关联 subgraph 追加 ~~~ 隐形边', () => {
    const code = 'graph TB\n  subgraph S1\n    A --> B\n  end\n  subgraph S2\n    C --> D\n  end\n';
    const out = autoAlignSubgraphs(code);
    expect(out).toContain('S1 ~~~ S2');
    // 不追加 linkStyle / classDef（用 ~~~ 无需隐藏手段）
    expect(out).not.toContain('linkStyle');
    expect(out).not.toContain('classDef');
  });

  it('已有跨 subgraph 边时不追加（S1-->S2 已关联）', () => {
    const code =
      'graph TB\n  subgraph S1\n    A\n  end\n  subgraph S2\n    C\n  end\n  S1 --> S2\n';
    expect(autoAlignSubgraphs(code)).toBe(code);
  });

  it('节点名包含 subgraph 名前缀时不误判（S1x 不是 S1）', () => {
    const code =
      'graph TB\n  subgraph S1\n    A\n  end\n  subgraph S2\n    C\n  end\n  S1x --> S2y\n';
    const out = autoAlignSubgraphs(code);
    // S1x/S2y 不是 subgraph 之间真实的边，仍应追加隐形边
    expect(out).toContain('S1 ~~~ S2');
  });

  it('不往已关联的一组 subgraph 上追加（三个 subgraph 两两有边）', () => {
    const code =
      'graph TB\n  subgraph A\n    a\n  end\n  subgraph B\n    b\n  end\n  subgraph C\n    c\n  end\n  A --> B\n  B --> C\n';
    expect(autoAlignSubgraphs(code)).toBe(code);
  });
});
