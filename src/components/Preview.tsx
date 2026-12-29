import { useEffect, useRef, useState } from 'react';
import type { UiConfig } from '../types';
import { renderMermaid, type RenderResult } from '../core/renderMermaid';
import ZoomViewer from './ZoomViewer';
import { useI18n } from '../i18n';

interface Props {
  code: string;
  cfg: UiConfig;
  onRenderDone: (
    svg: string | null,
    errorLine: number | undefined,
    code: string,
    cfg: UiConfig
  ) => void;
  onZoom: () => void;
  /** 当前预设的图表画布背景色（深色主题需要整块预览区一起沉下去） */
  canvasColor: string;
}

interface Rendered {
  result: RenderResult;
  code: string;
  cfg: UiConfig;
}

export default function Preview({ code, cfg, onRenderDone, onZoom, canvasColor }: Props) {
  const [rendered, setRendered] = useState<Rendered | null>(null);
  const [loading, setLoading] = useState(false);
  const { t } = useI18n();
  // 用 ref 存最新回调，避免回调引用变化导致 effect 重建定时器；
  // ref 赋值放在 effect 里（render 期间写 ref 会违反 react-hooks/refs）
  const cbRef = useRef(onRenderDone);
  useEffect(() => {
    cbRef.current = onRenderDone;
  }, [onRenderDone]);

  const empty = !code.trim();

  useEffect(() => {
    if (!code.trim()) return;
    let cancelled = false;
    // 防抖 + 渲染都放在定时器回调里，不在 effect 体内同步 setState
    const timer = setTimeout(async () => {
      if (cancelled) return;
      setLoading(true);
      let r: RenderResult;
      try {
        r = await renderMermaid(code, cfg);
      } catch (e: any) {
        r = { ok: false, error: e?.message ?? String(e) };
      }
      if (!cancelled) {
        setRendered({ result: r, code, cfg });
        setLoading(false);
        cbRef.current(
          r.ok ? (r.svg ?? null) : null,
          r.ok ? undefined : r.errorLine,
          code,
          cfg
        );
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [code, cfg]);

  // 结果是否对应当前源码与配置：防抖/渲染期间旧结果可以继续展示，但禁用交互与导出
  const current = !!rendered && rendered.code === code && rendered.cfg === cfg;
  const pending = !empty && !current;
  const busy = !empty && (pending || loading);
  const svg = empty ? null : rendered?.result.ok ? (rendered.result.svg ?? null) : null;
  const showError = !empty && current && !loading && !!rendered && !rendered.result.ok;
  const errorText = showError
    ? rendered?.result.errorLine
      ? t('preview.errorAtLine', { line: rendered.result.errorLine, message: rendered.result.error ?? '' })
      : rendered?.result.error ?? ''
    : '';

  return (
    <div className="preview-area" aria-busy={busy} style={{ backgroundColor: canvasColor }}>
      {/* 覆盖层绝对定位，出现/消失不挤占 .viewer 的布局，避免图表上下跳动 */}
      {!empty && busy && (
        <div className="loading" role="status">
          {t('preview.rendering')}
        </div>
      )}
      {showError && (
        <div className="error-banner" role="alert">
          {errorText}
        </div>
      )}
      <div className="viewer">
        <ZoomViewer
          svg={svg}
          onSingleClick={!empty && !busy && svg ? onZoom : undefined}
          ariaLabel={t('viewer.openZoom')}
          emptyText={empty ? t('preview.empty') : ''}
          badgeTitle={t('viewer.badgeTitle')}
        />
      </div>
    </div>
  );
}
