/**
 * 检测源码中多个顶层 subgraph 之间是否有相互有向边；
 * 若没有，在源码末尾追加隐形边把它们串成链，迫使 dagre/elk 上下分层。
 *
 * 保守解析策略：
 * - 只处理 flowchart/graph 源码（第一行非空、非 %% 注释的语句必须以 graph/flowchart 开头）；
 * - 只识别顶层 subgraph ID / ID["标题"] / ID[标题]（ID 为 [A-Za-z_][A-Za-z0-9_-]*）；
 * - 遇到嵌套 subgraph、缺少 end、无法识别 id 的声明（如 subgraph "标题"）
 *   或 subgraph 内/外出现无法解析的复杂语法时，原样返回，不猜、不误加边。
 *
 * 隐形边使用 mermaid 的 `~~~` 操作符：只参与布局、不绘制线条，
 * 因此不需要任何 linkStyle/classDef 隐藏手段，也不会和用户
 * 已有的 linkStyle 索引冲突。切勿给这些 subgraph 补
 * style fill:none,stroke:none——那会连子图本身的边框背景一起清掉。
 */

interface ParsedNodeToken {
  id: string;
  next: number;
}

interface ParsedEndpointGroup {
  ids: string[];
  next: number;
}

interface ParsedFlowStatement {
  nodes: string[];
  edges: Array<[string, string]>;
  invisibleEdges: Array<[string, string]>;
}

const HEADER_RE = /^(?:graph|flowchart)(?:-elk)?(?:\s+(?:TB|TD|BT|RL|LR))?\s*(?:;(.*))?$/i;
const SUBGRAPH_KEYWORD_RE = /^subgraph(?:\s|$)/;
const SUBGRAPH_DECL_RE = /^subgraph\s+([A-Za-z_][A-Za-z0-9_-]*)/;
const NON_NODE_STATEMENT_RE = /^(?:classDef|class|style|linkStyle|direction|click|accTitle|accDescr)\b/;
// 节点 id 允许字母数字下划线连字符；遇到 -- / -. / -> 等箭头起始片段时停止。
const NODE_ID_RE = /^[A-Za-z0-9_](?:[A-Za-z0-9_]|-(?![-.>]))*/;
const CLASS_NAME_RE = /^[A-Za-z_][A-Za-z0-9_-]*/;

const NO_TEXT_CONNECTORS: RegExp[] = [
  /^<?(?:-{2,}(?:>|[xo])|-{3,})/, // --> --- --x --o <--> <--- 等
  /^[ox]-{2,}[ox]/, // o--o x--x
  /^<?-\.+->?/, // -.-> -.- <-.-> 等
  /^<?(?:={2,}>|={3,})/, // ==> === <==> 等
];

const TEXT_CONNECTORS: RegExp[] = [
  /^<?--(.+?)(?:-{2,}>|-{2,}[xo]|-{3,})/, // -- text --> / -- text --- / -- text --x
  /^<?-\.+(.+?)\.+->?/, // -. text .-> / -. text .-
  /^==(.+?)(?:={2,}>|={3,})/, // == text ==> / == text ===
];

function skipSpaces(text: string, start: number): number {
  let i = start;
  while (i < text.length && /\s/.test(text[i])) i++;
  return i;
}

/** 剥离行内 %% 注释（双引号内的 %% 不视为注释） */
function stripLineComment(line: string): string {
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === '\\' && i + 1 < line.length) {
        i++;
        continue;
      }
      if (ch === '"') inQuote = false;
      continue;
    }
    if (ch === '"') {
      inQuote = true;
      continue;
    }
    if (ch === '%' && line[i + 1] === '%') return line.slice(0, i);
  }
  return line;
}

/** 按分号切分多个语句（忽略引号与括号内的分号）；括号/引号不配对时返回 null */
function splitStatements(line: string): string[] | null {
  const out: string[] = [];
  const stack: string[] = [];
  let inQuote = false;
  let start = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === '\\' && i + 1 < line.length) {
        i++;
        continue;
      }
      if (ch === '"') inQuote = false;
      continue;
    }
    if (ch === '"') {
      inQuote = true;
      continue;
    }
    if (ch === '[' || ch === '(' || ch === '{') {
      stack.push(ch === '[' ? ']' : ch === '(' ? ')' : '}');
      continue;
    }
    if (ch === ']' || ch === ')' || ch === '}') {
      if (stack.length === 0 || stack[stack.length - 1] !== ch) return null;
      stack.pop();
      continue;
    }
    if (ch === ';' && stack.length === 0) {
      out.push(line.slice(start, i));
      start = i + 1;
    }
  }
  if (inQuote || stack.length > 0) return null;
  out.push(line.slice(start));
  return out;
}

/** 从形状起始符开始消费完整的节点形状 / 标题括号，失败返回 -1 */
function consumeShape(text: string, start: number): number {
  const first = text[start];
  const stack: string[] = [];
  let i = start;
  if (first === '>') {
    stack.push(']');
    i++;
  } else if (first === '[') {
    stack.push(']');
    i++;
  } else if (first === '(') {
    stack.push(')');
    i++;
  } else if (first === '{') {
    stack.push('}');
    i++;
  } else {
    return -1;
  }

  while (i < text.length && stack.length > 0) {
    const ch = text[i];
    if (ch === '"') {
      i++;
      let closed = false;
      while (i < text.length) {
        if (text[i] === '\\' && i + 1 < text.length) {
          i += 2;
          continue;
        }
        if (text[i] === '"') {
          i++;
          closed = true;
          break;
        }
        i++;
      }
      if (!closed) return -1;
      continue;
    }
    if (ch === '[' || ch === '(' || ch === '{') {
      stack.push(ch === '[' ? ']' : ch === '(' ? ')' : '}');
      i++;
      continue;
    }
    if (ch === ']' || ch === ')' || ch === '}') {
      if (stack[stack.length - 1] !== ch) return -1;
      stack.pop();
      i++;
      continue;
    }
    i++;
  }
  if (stack.length > 0) return -1;
  return i;
}

/** 消费 |边标签|，未闭合返回 -1 */
function consumePipeLabel(text: string, start: number): number {
  if (text[start] !== '|') return -1;
  let i = start + 1;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"') {
      i++;
      let closed = false;
      while (i < text.length) {
        if (text[i] === '\\' && i + 1 < text.length) {
          i += 2;
          continue;
        }
        if (text[i] === '"') {
          i++;
          closed = true;
          break;
        }
        i++;
      }
      if (!closed) return -1;
      continue;
    }
    if (ch === '|') return i + 1;
    i++;
  }
  return -1;
}

/** 解析一个节点 id 及其附属形状 / :::class 修饰 */
function parseNodeToken(text: string, start: number): ParsedNodeToken | null {
  let pos = skipSpaces(text, start);
  const m = NODE_ID_RE.exec(text.slice(pos));
  if (!m) return null;
  const id = m[0];
  pos += id.length;

  // 剥离节点形状：[...] / (...) / {...} / >...]
  while (true) {
    const j = skipSpaces(text, pos);
    if (j >= text.length) break;
    const ch = text[j];
    if (ch === '[' || ch === '(' || ch === '{' || ch === '>') {
      const end = consumeShape(text, j);
      if (end < 0) return null;
      pos = end;
      continue;
    }
    break;
  }

  // 剥离 :::className
  if (text.startsWith(':::', pos)) {
    const clsStart = pos + 3;
    const cm = CLASS_NAME_RE.exec(text.slice(clsStart));
    if (!cm) return null;
    pos = clsStart + cm[0].length;
  }

  return { id, next: pos };
}

/** 解析箭头 / 连接符，返回结束位置及是否为 ~~~ 隐形边 */
function parseConnector(text: string, start: number): { next: number; invisible: boolean } | null {
  const i = skipSpaces(text, start);
  const rest = text.slice(i);

  const hidden = /^~{3,}/.exec(rest);
  if (hidden) return { next: i + hidden[0].length, invisible: true };

  // 先尝试无文本箭头，避免 -- text --> 被误拆成普通 -- 与文本节点
  for (const re of NO_TEXT_CONNECTORS) {
    const m = re.exec(rest);
    if (m) return { next: i + m[0].length, invisible: false };
  }
  for (const re of TEXT_CONNECTORS) {
    const m = re.exec(rest);
    if (m) return { next: i + m[0].length, invisible: false };
  }
  return null;
}

/** 解析 A & B 形式的端点组 */
function parseEndpointGroup(text: string, start: number): ParsedEndpointGroup | null {
  const first = parseNodeToken(text, start);
  if (!first) return null;
  const ids: string[] = [first.id];
  let pos = first.next;

  while (true) {
    const afterWs = skipSpaces(text, pos);
    if (text[afterWs] !== '&') break;
    const nextStart = skipSpaces(text, afterWs + 1);
    const node = parseNodeToken(text, nextStart);
    if (!node) return null;
    ids.push(node.id);
    pos = node.next;
  }

  return { ids, next: pos };
}

/** 解析一条节点/边语句；无法完整解析时返回 null（调用方保守放弃） */
function parseFlowStatement(statement: string): ParsedFlowStatement | null {
  let pos = skipSpaces(statement, 0);
  if (pos >= statement.length) return null;

  const firstGroup = parseEndpointGroup(statement, pos);
  if (!firstGroup) return null;
  const groups: string[][] = [firstGroup.ids];
  const connectorInvisible: boolean[] = [];
  pos = firstGroup.next;

  while (true) {
    pos = skipSpaces(statement, pos);
    if (pos >= statement.length) break;

    let p = pos;
    // 允许 A |label| --> B 形式
    if (statement[p] === '|') {
      const afterLabel = consumePipeLabel(statement, p);
      if (afterLabel < 0) return null;
      p = skipSpaces(statement, afterLabel);
    }

    const conn = parseConnector(statement, p);
    if (!conn) return null;
    p = skipSpaces(statement, conn.next);

    // 允许 A -->|label| B 形式
    if (statement[p] === '|') {
      const afterLabel = consumePipeLabel(statement, p);
      if (afterLabel < 0) return null;
      p = skipSpaces(statement, afterLabel);
    }

    const nextGroup = parseEndpointGroup(statement, p);
    if (!nextGroup) return null;
    groups.push(nextGroup.ids);
    connectorInvisible.push(conn.invisible);
    pos = nextGroup.next;
  }

  const nodes: string[] = [];
  for (const group of groups) {
    for (const id of group) nodes.push(id);
  }

  const edges: Array<[string, string]> = [];
  const invisibleEdges: Array<[string, string]> = [];
  for (let i = 0; i < connectorInvisible.length; i++) {
    const left = groups[i];
    const right = groups[i + 1];
    for (const u of left) {
      for (const v of right) {
        if (connectorInvisible[i]) invisibleEdges.push([u, v]);
        else edges.push([u, v]);
      }
    }
  }

  return { nodes, edges, invisibleEdges };
}

/** 解析顶层 subgraph 声明；不符合允许格式时返回 null */
function parseSubgraphDeclaration(statement: string): { id: string } | null {
  const m = SUBGRAPH_DECL_RE.exec(statement);
  if (!m) return null;
  const afterId = m[0].length;
  const rest = statement.slice(afterId).trim();
  if (rest === '') return { id: m[1] };

  const bracketStart = skipSpaces(statement, afterId);
  if (statement[bracketStart] !== '[') return null;
  const end = consumeShape(statement, bracketStart);
  if (end < 0) return null;
  if (skipSpaces(statement, end) !== statement.length) return null;
  return { id: m[1] };
}

/** 无向 pair key，用于避免重复追加同一对隐形边 */
function pairKey(a: string, b: string): string {
  return a <= b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
}

export function autoAlignSubgraphs(code: string): string {
  const lines = code.split(/\r?\n/);

  // 1. 只处理 flowchart/graph：找到第一行非空、非 %% 注释的有效行
  let headerIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t !== '' && !t.startsWith('%%')) {
      headerIndex = i;
      break;
    }
  }
  if (headerIndex < 0) return code;

  const headerText = stripLineComment(lines[headerIndex]).trim();
  if (!/^(?:graph|flowchart)\b/i.test(headerText)) return code;
  const headerMatch = HEADER_RE.exec(headerText);
  if (!headerMatch) return code;

  const subgraphs: string[] = [];
  const subgraphSet = new Set<string>();
  const members = new Map<string, Set<string>>();
  const businessEdges: Array<[string, string]> = [];
  const invisiblePairs = new Set<string>();

  let depth = 0;
  let current: string | null = null;
  let aborted = false;

  const handleStatement = (raw: string): void => {
    if (aborted) return;
    const statement = raw.trim();
    if (statement === '') return;

    // subgraph 声明 / end 维护深度；嵌套、未知声明一律保守放弃
    if (SUBGRAPH_KEYWORD_RE.test(statement)) {
      if (depth > 0) {
        aborted = true;
        return;
      }
      const decl = parseSubgraphDeclaration(statement);
      if (!decl) {
        aborted = true;
        return;
      }
      depth = 1;
      current = decl.id;
      if (!subgraphSet.has(decl.id)) {
        subgraphSet.add(decl.id);
        subgraphs.push(decl.id);
      }
      return;
    }

    if (statement === 'end') {
      if (depth === 0) {
        aborted = true;
        return;
      }
      depth = 0;
      current = null;
      return;
    }

    // class / style / classDef / linkStyle / direction / click 等非节点语句直接跳过
    if (NON_NODE_STATEMENT_RE.test(statement)) return;

    const parsed = parseFlowStatement(statement);
    if (!parsed) {
      aborted = true;
      return;
    }

    for (const id of parsed.nodes) {
      if (current !== null) {
        let set = members.get(id);
        if (!set) {
          set = new Set<string>();
          members.set(id, set);
        }
        set.add(current);
      }
    }
    for (const pair of parsed.edges) businessEdges.push(pair);
    for (const [u, v] of parsed.invisibleEdges) invisiblePairs.add(pairKey(u, v));
  };

  for (let i = 0; i < lines.length && !aborted; i++) {
    if (i === headerIndex) {
      const rest = headerMatch[1] ?? '';
      if (rest.trim() !== '') {
        const parts = splitStatements(rest);
        if (!parts) {
          aborted = true;
          break;
        }
        for (const part of parts) {
          handleStatement(part);
          if (aborted) break;
        }
      }
      continue;
    }

    const stripped = stripLineComment(lines[i]);
    if (stripped.trim() === '') continue;
    const parts = splitStatements(stripped);
    if (!parts) {
      aborted = true;
      break;
    }
    for (const part of parts) {
      handleStatement(part);
      if (aborted) break;
    }
  }

  // 缺少 end 或不配对 end、嵌套、无法解析等：保守原样返回
  if (aborted || depth !== 0) return code;
  if (subgraphs.length < 2) return code;

  // 4. 边的判定：节点所属 subgraph（含端点本身是 subgraph id）精确匹配
  const candidates = (id: string): Set<string> => {
    const result = new Set<string>();
    const mem = members.get(id);
    if (mem) {
      for (const s of mem) result.add(s);
    }
    if (subgraphSet.has(id)) result.add(id);
    return result;
  };

  const linked = new Set<string>();
  for (const [u, v] of businessEdges) {
    const left = candidates(u);
    const right = candidates(v);
    if (left.size === 0 || right.size === 0) continue;
    for (const a of left) {
      for (const b of right) {
        if (a !== b) {
          linked.add(a);
          linked.add(b);
        }
      }
    }
  }

  // 找出顶层独立的、无相互边的 subgraph 链片段（按声明顺序）
  const chainOrder = subgraphs.filter((s) => !linked.has(s));
  if (chainOrder.length < 2) return code;

  // 追加隐形边。用 mermaid 的 `~~~` 操作符：它在布局层面建立从属关系
  // （把两个 subgraph 拉到同一层级链上），但不绘制任何线条。
  // 注意：不要给这些 subgraph 追加 style fill:none,stroke:none——
  // mermaid 会把它转成 SVG 内联 !important 样式，直接把子图的
  // 填充和描边全部清掉（子图分组视觉消失）。
  const edgeLines: string[] = [];
  for (let i = 0; i < chainOrder.length - 1; i++) {
    const a = chainOrder[i];
    const b = chainOrder[i + 1];
    // 原 code 已有同一对隐形边时不再重复追加，保证幂等
    if (invisiblePairs.has(pairKey(a, b))) continue;
    edgeLines.push(`${a} ~~~ ${b}`);
  }
  if (edgeLines.length === 0) return code;

  const hidden = `
%% === 自动对齐：以下为追加的隐形边（~~~ 不绘制线条，仅参与布局），不参与业务逻辑 ===
${edgeLines.join('\n')}
`;
  return code + hidden;
}
