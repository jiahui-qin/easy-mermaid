import { useCallback, useEffect, useRef, useState } from 'react';
import Editor from './components/Editor';
import Preview from './components/Preview';
import ConfigPanel from './components/ConfigPanel';
import TopBar from './components/TopBar';
import ExportDialog from './components/ExportDialog';
import ZoomModal from './components/ZoomModal';
import { defaultState, SAMPLE } from './defaultState';
import { decodeState, sanitizeCfg } from './core/shareUrl';
import { getPreset } from './core/presets';
import { applyTheme } from './theme';
import { I18nProvider, useI18n } from './i18n';
import type { AppState, UiConfig } from './types';

const DRAFT_KEY = 'bm-draft-v1';
const UI_THEME_KEY = 'bm-ui-theme';

const MOBILE_TABS = [
  { id: 'edit', labelKey: 'mobile.edit' },
  { id: 'preview', labelKey: 'mobile.preview' },
  { id: 'style', labelKey: 'mobile.style' },
] as const;
type MobileTab = (typeof MOBILE_TABS)[number]['id'];

/** 读草稿：本地存储内容同样经过 sanitizeCfg，避免旧版本/被篡改的数据直接进渲染 */
function readDraft(): AppState | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.code !== 'string') return null;
    return { code: parsed.code, cfg: sanitizeCfg(parsed.cfg) };
  } catch {
    return null;
  }
}

/**
 * 初始状态优先级：分享链接 hash > 本地草稿 > 默认示例。
 * 返回值带 fromHash，避免打开别人的分享链接时立刻覆盖自己未分享的草稿。
 */
function loadInitialState(): { state: AppState; fromHash: boolean } {
  if (typeof window !== 'undefined') {
    const shared = decodeState(window.location.hash);
    if (shared) return { state: { code: shared.code, cfg: shared.cfg }, fromHash: true };
    const draft = readDraft();
    if (draft) return { state: draft, fromHash: false };
  }
  return { state: defaultState, fromHash: false };
}

export default function App() {
  return (
    <I18nProvider>
      <Workbench />
    </I18nProvider>
  );
}

interface LastRender {
  svg: string | null;
  errorLine?: number;
  /** 这份 SVG 对应的源码与配置快照（引用相等），用来判断导出/放大是否仍是最新 */
  code: string;
  cfg: UiConfig;
}

function Workbench() {
  const { t } = useI18n();
  const [initial] = useState(loadInitialState);
  const [state, setState] = useState<AppState>(initial.state);
  const fromHashRef = useRef(initial.fromHash);
  const editedRef = useRef(false);

  const [lastRender, setLastRender] = useState<LastRender | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('edit');

  // 界面明暗是独立的本地偏好，不随预设切换而变。
  // 没保存过偏好时跟随系统（系统切换时实时跟随）；只有用户手动切换过才固定并持久化。
  const [themeState, setThemeState] = useState<{ theme: 'light' | 'dark'; explicit: boolean }>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(UI_THEME_KEY);
        if (saved === 'light' || saved === 'dark') return { theme: saved, explicit: true };
      } catch {
        /* 隐私模式等场景下 localStorage 不可用 */
      }
      if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
        return { theme: 'dark', explicit: false };
      }
    }
    return { theme: 'light', explicit: false };
  });
  const uiTheme = themeState.theme;

  useEffect(() => {
    applyTheme(uiTheme);
  }, [uiTheme]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      setThemeState((s) => (s.explicit ? s : { theme: e.matches ? 'dark' : 'light', explicit: false }));
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const toggleTheme = () => {
    const next = uiTheme === 'light' ? 'dark' : 'light';
    setThemeState({ theme: next, explicit: true });
    try {
      window.localStorage.setItem(UI_THEME_KEY, next);
    } catch {
      /* 忽略写入失败 */
    }
  };

  // 草稿自动保存（250ms 防抖）。打开分享链接后若未做任何修改，不覆盖本地已有草稿。
  useEffect(() => {
    if (fromHashRef.current && !editedRef.current) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(state));
      } catch {
        /* 忽略配额/隐私模式错误，编辑本身不受影响 */
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [state]);

  // 浏览器前进/后退或手动改 hash 时，载入新的分享状态
  useEffect(() => {
    const onHashChange = () => {
      const shared = decodeState(window.location.hash);
      if (!shared) return;
      editedRef.current = true;
      fromHashRef.current = false;
      setState({ code: shared.code, cfg: shared.cfg });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // 打开分享链接后的第一次编辑：清掉地址栏里的旧 hash。
  // 否则刷新时 hash 优先级高于草稿，会把用户刚做的修改覆盖回旧分享内容。
  const markEdited = useCallback(() => {
    editedRef.current = true;
    if (fromHashRef.current) {
      fromHashRef.current = false;
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        /* 某些嵌入式环境禁用 history API，忽略即可 */
      }
    }
  }, []);

  const setCode = useCallback(
    (code: string) => {
      markEdited();
      setState((s) => ({ ...s, code }));
    },
    [markEdited]
  );

  const setCfg = useCallback(
    (cfg: UiConfig) => {
      markEdited();
      setState((s) => ({ ...s, cfg }));
    },
    [markEdited]
  );

  const loadSample = useCallback(() => {
    markEdited();
    setState((s) => ({ ...s, code: SAMPLE }));
  }, [markEdited]);

  const onRenderDone = useCallback(
    (svg: string | null, errorLine: number | undefined, code: string, cfg: UiConfig) => {
      setLastRender({ svg, errorLine, code, cfg });
    },
    []
  );

  // 只有“当前源码与配置”都对应同一份渲染结果时，才允许导出/放大，避免导出上一版旧图
  const fresh = !!lastRender && lastRender.code === state.code && lastRender.cfg === state.cfg;
  const lastSvg = fresh && lastRender ? lastRender.svg : null;
  const errorLine = fresh && lastRender ? lastRender.errorLine : undefined;

  // 导出“当前主题背景”取预设自己的图表背景（cyberpunk #0a0118 / solarized #fdf6e3…），
  // 透明背景（whiteboard）或 default 主题回退到按图表明暗给的中性底色。
  const presetBg =
    state.cfg.extraThemeVariables?.background ??
    getPreset(state.cfg.preset).cfg.extraThemeVariables?.background;
  const themeBg =
    typeof presetBg === 'string' && presetBg !== 'transparent'
      ? presetBg
      : state.cfg.theme === 'dark'
        ? '#0c0a09'
        : '#ffffff';

  return (
    <div className="app" data-mobile-tab={mobileTab}>
      <div className="top">
        <TopBar
          state={state}
          theme={uiTheme}
          onToggleTheme={toggleTheme}
          onExport={() => setExportOpen(true)}
          onLoadSample={loadSample}
          exportDisabled={!lastSvg}
        />
        <nav className="mobile-tabs" role="tablist" aria-label={t('mobile.tabs')}>
          {MOBILE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mobileTab === tab.id}
              className="mobile-tab"
              onClick={() => setMobileTab(tab.id)}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </nav>
      </div>
      <div className="main">
        <div className="editor-area">
          <Editor value={state.code} errorLine={errorLine} onChange={setCode} />
        </div>
        <Preview
          code={state.code}
          cfg={state.cfg}
          onRenderDone={onRenderDone}
          onZoom={() => setZoomOpen(true)}
          canvasColor={themeBg}
        />
      </div>
      <ConfigPanel cfg={state.cfg} onChange={setCfg} />
      {exportOpen && (
        <ExportDialog
          svg={lastSvg}
          defaultFilename="mermaid"
          themeColor={themeBg}
          onClose={() => setExportOpen(false)}
        />
      )}
      {zoomOpen && (
        <ZoomModal svg={lastSvg} canvasColor={themeBg} onClose={() => setZoomOpen(false)} />
      )}
    </div>
  );
}
