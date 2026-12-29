import { useState } from 'react';
import type { UiConfig } from '../types';
import { configFields } from '../core/configSchema';
import {
  defaultUiConfig,
  isConfigModified,
  presets,
  resolvePresetCfg,
} from '../core/presets';
import { useI18n } from '../i18n';

interface Props {
  cfg: UiConfig;
  onChange: (c: UiConfig) => void;
}

/** mermaid 内置 default 主题（Classic）忽略这些设计字段，锁住以避免"改了没反应"的死控件 */
const NATIVE_THEME_LOCKED = new Set<string>([
  'fontSize',
  'fontFamily',
  'primaryColor',
  'primaryBorderColor',
  'lineColor',
  'clusterBkg',
]);

function swatchClusterBorder(preset: (typeof presets)[number]): string {
  const border = preset.cfg.extraThemeVariables?.clusterBorder;
  if (typeof border === 'string' && border !== 'transparent') return border;
  return preset.cfg.primaryBorderColor ?? defaultUiConfig.primaryBorderColor;
}

export default function ConfigPanel({ cfg, onChange }: Props) {
  const { t } = useI18n();
  const modified = isConfigModified(cfg);
  const nativeTheme = cfg.mermaidTheme === 'default';

  // 高级 JSON 草稿：外部配置变化（切换预设/恢复预设/草稿恢复）时同步；
  // lastCfg 记录最近一次已知的 cfg.extraThemeVariables 引用——
  // applyAdvanced 自己发出的对象先写入 lastCfg，下一次渲染就不会把 textarea 重排/跳动。
  const [advancedText, setAdvancedText] = useState(() =>
    JSON.stringify(cfg.extraThemeVariables ?? {}, null, 2)
  );
  const [advancedErr, setAdvancedErr] = useState<string | null>(null);
  const [lastCfg, setLastCfg] = useState(cfg.extraThemeVariables);
  if (cfg.extraThemeVariables !== lastCfg) {
    setLastCfg(cfg.extraThemeVariables);
    setAdvancedText(JSON.stringify(cfg.extraThemeVariables ?? {}, null, 2));
    setAdvancedErr(null);
  }

  const patch = (k: keyof UiConfig, v: unknown) => {
    onChange({ ...cfg, [k]: v });
  };

  const applyAdvanced = (text: string) => {
    setAdvancedText(text);
    try {
      const parsed = JSON.parse(text.trim() || '{}');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setAdvancedErr(t('config.advancedObjectError'));
        return;
      }
      setAdvancedErr(null);
      setLastCfg(parsed);
      onChange({ ...cfg, extraThemeVariables: parsed as Record<string, unknown> });
    } catch (e: any) {
      setAdvancedErr(e?.message ?? String(e));
    }
  };

  const resetAdvanced = () => {
    const next = { ...resolvePresetCfg(cfg.preset).extraThemeVariables };
    setAdvancedText(JSON.stringify(next, null, 2));
    setAdvancedErr(null);
    setLastCfg(next);
    onChange({ ...cfg, extraThemeVariables: next });
  };

  return (
    <aside className="panel" aria-label={t('config.panelLabel')}>
      <div className="section">
        <div className="section-head">
          <h2>{t('config.presets')}</h2>
          {modified && (
            <button
              type="button"
              className="link-action"
              onClick={() => onChange(resolvePresetCfg(cfg.preset))}
            >
              {t('config.resetPreset')}
            </button>
          )}
        </div>
        {modified && <div className="modified-note">{t('config.modified')}</div>}
        <div className="preset-grid" role="group" aria-label={t('config.presets')}>
          {presets.map((p) => {
            const active = cfg.preset === p.id;
            return (
              <button
                type="button"
                key={p.id}
                className={`preset-card ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => onChange(resolvePresetCfg(p.id))}
              >
                <div className="preset-head">
                  <div className="name">{t(p.nameKey)}</div>
                  <div className="swatches" aria-hidden="true">
                    <span
                      className="dot"
                      style={{
                        background: p.cfg.primaryColor ?? defaultUiConfig.primaryColor,
                        borderColor:
                          p.cfg.primaryBorderColor ?? defaultUiConfig.primaryBorderColor,
                      }}
                    />
                    <span
                      className="dot"
                      style={{
                        background: p.cfg.clusterBkg ?? defaultUiConfig.clusterBkg,
                        borderColor: swatchClusterBorder(p),
                      }}
                    />
                    <span
                      className="dot dot-line"
                      style={{ background: p.cfg.lineColor ?? defaultUiConfig.lineColor }}
                    />
                  </div>
                </div>
                <div className="desc">{t(p.descKey)}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="section">
        <h2>{t('config.common')}</h2>
        {nativeTheme && (
          <div className="hint native-note" role="note">
            {t('config.nativeThemeNote')}
          </div>
        )}
        {configFields.map((f) => {
          const hint = f.hintKey ? t(f.hintKey) : '';
          const inputId = `cfg-${String(f.key)}`;
          const hintId = hint ? `${inputId}-hint` : undefined;
          const describedBy = hintId ? { 'aria-describedby': hintId } : {};
          const locked = nativeTheme && NATIVE_THEME_LOCKED.has(String(f.key));
          return (
            <div className="field" key={String(f.key)}>
              <label htmlFor={inputId}>{t(f.labelKey)}</label>
              {f.kind === 'select' && (
                <select
                  id={inputId}
                  value={String(cfg[f.key])}
                  onChange={(e) => patch(f.key, e.target.value)}
                  disabled={locked}
                  {...describedBy}
                >
                  {f.options!.map((o) => (
                    <option key={o.value} value={o.value}>
                      {t(o.labelKey)}
                    </option>
                  ))}
                </select>
              )}
              {f.kind === 'number' && (
                <input
                  id={inputId}
                  type="number"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={Number(cfg[f.key])}
                  onChange={(e) => patch(f.key, Number(e.target.value))}
                  disabled={locked}
                  {...describedBy}
                />
              )}
              {f.kind === 'text' && (
                <input
                  id={inputId}
                  type="text"
                  value={String(cfg[f.key])}
                  onChange={(e) => patch(f.key, e.target.value)}
                  disabled={locked}
                  {...describedBy}
                />
              )}
              {f.kind === 'color' && (
                <input
                  id={inputId}
                  type="color"
                  value={normalizeColor(String(cfg[f.key]))}
                  onChange={(e) => patch(f.key, e.target.value)}
                  disabled={locked}
                  {...describedBy}
                />
              )}
              {f.kind === 'toggle' && (
                <input
                  id={inputId}
                  type="checkbox"
                  checked={Boolean(cfg[f.key])}
                  onChange={(e) => patch(f.key, e.target.checked)}
                  {...describedBy}
                />
              )}
              {hint && (
                <div className="hint" id={hintId}>
                  {hint}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="section">
        <h2>{t('config.theme')}</h2>
        <div className="field">
          <select
            id="cfg-chart-theme"
            aria-label={t('config.theme')}
            aria-describedby="cfg-chart-theme-hint"
            value={cfg.theme}
            onChange={(e) => patch('theme', e.target.value as 'light' | 'dark')}
            disabled={nativeTheme}
          >
            <option value="light">{t('config.themeLight')}</option>
            <option value="dark">{t('config.themeDark')}</option>
          </select>
          <div className="hint" id="cfg-chart-theme-hint">
            {t('config.themeHint')}
          </div>
        </div>
      </div>

      <details className="section advanced">
        <summary>{t('config.advanced')}</summary>
        <textarea
          className="advanced-json"
          value={advancedText}
          onChange={(e) => applyAdvanced(e.target.value)}
          spellCheck={false}
          aria-label={t('config.advanced')}
          aria-invalid={!!advancedErr}
        />
        {advancedErr && (
          <div className="hint error-hint" role="alert">
            {advancedErr}
          </div>
        )}
        <div className="advanced-actions">
          <button type="button" className="link-action" onClick={resetAdvanced}>
            {t('config.resetAdvanced')}
          </button>
        </div>
      </details>
    </aside>
  );
}

/** 把 8 位 hex 或其他颜色转回 #rrggbb，便于 input[type=color] 显示 */
function normalizeColor(v: string): string {
  if (/^#[0-9a-f]{6}$/i.test(v)) return v;
  if (/^#[0-9a-f]{8}$/i.test(v)) return v.slice(0, 7);
  if (/^#[0-9a-f]{3}$/i.test(v)) {
    const r = v[1]; const g = v[2]; const b = v[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return '#3b82f6';
}
