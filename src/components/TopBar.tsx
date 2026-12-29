import { useEffect, useRef, useState } from 'react';
import { getPreset } from '../core/presets';
import { encodeState } from '../core/shareUrl';
import { useI18n } from '../i18n';
import { LOCALE_LABELS, type Locale } from '../i18n/types';
import type { AppState } from '../types';

interface Props {
  state: AppState;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onExport: () => void;
  onLoadSample: () => void;
  exportDisabled?: boolean;
}

/** 教程入口按当前界面语言选择中/英文静态目录，兼容根路径、/en/ 与子路径部署 */
function tutorialHref(locale: Locale): string {
  const inEnglishDir =
    typeof window !== 'undefined' && /(^|\/)en(\/|$)/.test(window.location.pathname);
  if (locale === 'en') {
    return inEnglishDir ? 'tutorials/mermaid-syntax/' : 'en/tutorials/mermaid-syntax/';
  }
  return inEnglishDir ? '../tutorials/mermaid-syntax/' : 'tutorials/mermaid-syntax/';
}

export default function TopBar({
  state,
  theme,
  onToggleTheme,
  onExport,
  onLoadSample,
  exportDisabled = false,
}: Props) {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | null>(null);
  const { t, locale, setLocale } = useI18n();

  useEffect(
    () => () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    },
    []
  );

  const share = async () => {
    const hash = encodeState(state);
    const url = `${location.origin}${location.pathname}${hash}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => {
        copyTimer.current = null;
        setCopied(false);
      }, 1600);
    } catch {
      window.prompt(t('topbar.copyPrompt'), url);
    }
  };

  const preset = getPreset(state.cfg.preset);
  const engineLabel = state.cfg.renderer === 'elk' ? 'ELK' : 'Dagre';

  // 语言切换：EN ↔ 中文
  const nextLocale: Locale = locale === 'en' ? 'zh-CN' : 'en';

  return (
    <header className="topbar">
      <h1>{t('app.title')}</h1>
      <span className="chip">
        {t('topbar.currentPreset', {
          preset: t(preset.nameKey),
          engine: engineLabel,
        })}
        {state.cfg.look === 'handDrawn' ? ` · ${t('topbar.handDrawn')}` : ''}
      </span>
      <div className="spacer" />
      <a className="link-btn" href={tutorialHref(locale)}>
        {t('topbar.tutorials')}
      </a>
      <button
        type="button"
        className="sample-btn"
        onClick={onLoadSample}
        title={t('topbar.sampleTitle')}
      >
        {t('topbar.sample')}
      </button>
      <button
        type="button"
        onClick={() => setLocale(nextLocale)}
        title={t('app.langLabel')}
        aria-label={`${t('app.langLabel')}: ${LOCALE_LABELS[nextLocale]}`}
        className="lang-switch"
      >
        🌐 {LOCALE_LABELS[nextLocale]}
      </button>
      <button type="button" className="share-btn" onClick={share} aria-live="polite">
        {copied ? t('topbar.copied') : t('topbar.share')}
      </button>
      <button type="button" onClick={onToggleTheme}>
        {theme === 'light' ? t('topbar.themeDark') : t('topbar.themeLight')}
      </button>
      <button type="button" className="primary" onClick={onExport} disabled={exportDisabled}>
        {t('topbar.export')}
      </button>
    </header>
  );
}
