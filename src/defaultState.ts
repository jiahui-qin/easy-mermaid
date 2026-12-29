import { resolvePresetCfg } from './core/presets';

/**
 * 默认示例图：Easy Mermaid 自身的架构与数据流。
 *
 * 选它作为默认内容有三个原因：
 * 1. 用户打开工具就能立刻看懂它在做什么，而不是一张无关的业务图；
 * 2. 图里覆盖了 subgraph / 虚线边 / 节点多行标签 / 跨层连线，正好演示工具能力；
 *    刻意不写 classDef 硬编码颜色——节点色必须完全交给当前预设，否则暗色主题会被浅色覆盖。
 * 3. 它本身就是一张"自解释文档"，随项目演进一起更新。
 */
export const SAMPLE = `flowchart TB
    subgraph UI["UI Layer · src/components"]
        Editor["Editor.tsx<br/>CodeMirror 6<br/>mermaid syntax highlight"]
        Preview["Preview.tsx<br/>300ms debounce<br/>live re-render"]
        Config["ConfigPanel.tsx<br/>13 presets + form"]
        TopBar["TopBar.tsx<br/>share · theme · lang"]
        Export["ExportDialog.tsx<br/>PNG / JPG / SVG"]
        Zoom["ZoomModal + ZoomViewer<br/>wheel zoom · drag pan"]
    end

    subgraph CORE["Core Layer · src/core"]
        Init["injectInit.ts<br/>UiConfig → init directive"]
        Align["autoAlign.ts<br/>orphan subgraph align"]
        Render["renderMermaid.ts<br/>mermaid.render<br/>+ polishSvg()"]
        Presets["presets.ts<br/>13 style presets"]
        Schema["configSchema.ts<br/>form field schema"]
        Img["exportImage.ts<br/>foreignObject → text"]
        Share["shareUrl.ts<br/>pako + base64url"]
    end

    subgraph OUT["Output"]
        Svg["Polished SVG"]
        Png["PNG / JPG @1-3x"]
        Link["Shareable URL #hash"]
    end

    Editor -->|"mermaid source"| Init
    Config -->|"UiConfig"| Init
    Presets -->|"preset style"| Config
    Schema -->|"field schema"| Config
    Init --> Align --> Render
    Render -->|"polished svg"| Preview
    Render --> Img
    Render --> Share
    Img --> Png
    Share --> Link
    TopBar -.->|"open modal"| Export
    TopBar -.->|"open modal"| Zoom
    Preview -.->|"click to zoom"| Zoom
`;

export const DEFAULT_CODE = SAMPLE;

export const defaultState = {
  code: DEFAULT_CODE,
  // 首次打开就应用完整 Modern 预设（含辅助色），而不是只有基础字段的壳配置
  cfg: resolvePresetCfg('modern'),
};
