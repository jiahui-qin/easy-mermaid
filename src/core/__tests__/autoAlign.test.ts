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

  it('非 flowchart/graph 源码原样返回', () => {
    const code = 'sequenceDiagram\n  subgraph S1\n    A\n  end\n  subgraph S2\n    B\n  end\n';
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

  it('支持 subgraph ID["标题"] 与 ID[标题] 声明', () => {
    const code =
      'graph TB\n  subgraph S1["第一组"]\n    A\n  end\n  subgraph S2[第二组]\n    B\n  end\n';
    const out = autoAlignSubgraphs(code);
    expect(out).toContain('S1 ~~~ S2');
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

  it('节点级跨子图边视为已关联，不追加隐形边', () => {
    const code =
      'graph TB\n  subgraph S1\n    A\n  end\n  subgraph S2\n    B\n  end\n  A --> B\n';
    expect(autoAlignSubgraphs(code)).toBe(code);
  });

  it('A & B --> C 的多节点跨子图边视为已关联', () => {
    const code =
      'graph TB\n  subgraph S1\n    A\n    B\n  end\n  subgraph S2\n    C\n  end\n  A & B --> C\n';
    expect(autoAlignSubgraphs(code)).toBe(code);
  });

  it('链式边 A --> B --> C 能识别跨子图关联', () => {
    const code =
      'graph TB\n  subgraph S1\n    A\n  end\n  subgraph S2\n    B\n  end\n  subgraph S3\n    C\n  end\n  A --> B --> C\n';
    expect(autoAlignSubgraphs(code)).toBe(code);
  });

  it('带文本箭头（-- text --> / -. text .-> / == text ==>）能识别跨子图关联', () => {
    const edges = ['A -- 说明 --> B', 'A -. 说明 .-> B', 'A == 说明 ==> B'];
    for (const edge of edges) {
      const code =
        'graph TB\n  subgraph S1\n    A[起点]\n  end\n  subgraph S2\n    B(终点)\n  end\n  ' +
        edge +
        '\n';
      expect(autoAlignSubgraphs(code)).toBe(code);
    }
  });

  it('subgraph "标题" 无法识别 id 时原样返回', () => {
    const code =
      'graph TB\n  subgraph "标题"\n    A\n  end\n  subgraph S2\n    B\n  end\n';
    expect(autoAlignSubgraphs(code)).toBe(code);
  });

  it('嵌套 subgraph 时原样返回', () => {
    const code =
      'graph TB\n  subgraph S1\n    A\n    subgraph Inner\n      B\n    end\n  end\n  subgraph S2\n    C\n  end\n';
    expect(autoAlignSubgraphs(code)).toBe(code);
  });

  it('缺少 end 时原样返回', () => {
    const code =
      'graph TB\n  subgraph S1\n    A\n  end\n  subgraph S2\n    B\n';
    expect(autoAlignSubgraphs(code)).toBe(code);
  });

  it('subgraph 内出现无法解析的复杂语法时原样返回', () => {
    const code =
      'graph TB\n  subgraph S1\n    A[未闭合\n  end\n  subgraph S2\n    B\n  end\n';
    expect(autoAlignSubgraphs(code)).toBe(code);
  });

  it('重复调用幂等，不重复追加隐形边', () => {
    const code = 'graph TB\n  subgraph S1\n    A\n  end\n  subgraph S2\n    C\n  end\n';
    const once = autoAlignSubgraphs(code);
    expect(once).toContain('S1 ~~~ S2');
    const twice = autoAlignSubgraphs(once);
    expect(twice).toBe(once);
    expect(twice.split('S1 ~~~ S2').length - 1).toBe(1);
  });
});
