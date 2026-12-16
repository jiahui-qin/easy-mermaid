import { describe, expect, it } from 'vitest';
import { encodeState, decodeState } from '../shareUrl';
import { defaultState } from '../../defaultState';
import type { AppState } from '../../types';

const sample: AppState = {
  code: 'graph TB\n  A["中文节点 🔧<br/>多行"] --> B\n',
  cfg: { ...defaultState.cfg, preset: 'cyberpunk' },
};

describe('shareUrl roundtrip', () => {
  it('encode → decode 还原完整 state（含 emoji 与多行标签）', () => {
    const hash = encodeState(sample);
    const restored = decodeState(hash);
    expect(restored).not.toBeNull();
    expect(restored!.code).toBe(sample.code);
    expect(restored!.cfg.preset).toBe('cyberpunk');
  });

  it('编码结果是 base64url（无 + / =，直接可放进 URL）', () => {
    const hash = encodeState(sample);
    const body = hash.replace(/^#/, '');
    expect(body).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('压缩确实生效：长源码的 hash 比原始 JSON 短', () => {
    const big: AppState = {
      code: Array.from({ length: 40 }, (_, i) => `  N${i}["节点 ${i}"] --> N${i + 1}`).join('\n'),
      cfg: defaultState.cfg,
    };
    const hash = encodeState(big);
    expect(hash.length).toBeLessThan(JSON.stringify(big).length);
  });
});

describe('decodeState 容错', () => {
  it('空 hash 返回 null', () => {
    expect(decodeState('')).toBeNull();
    expect(decodeState('#')).toBeNull();
  });

  it('非法 base64url 返回 null（不抛异常）', () => {
    expect(decodeState('#!!!not-base64!!!')).toBeNull();
  });

  it('合法 base64url 但解压后不是 JSON 返回 null', () => {
    // "garbage" 的 deflate 有效载荷：随便一个能解压的字节串不太可靠，
    // 直接用 btoa 编码一段文本再试 —— pako.inflate 会抛，被 catch 住
    const fake = btoa('this-is-not-deflated-data');
    expect(decodeState('#' + fake)).toBeNull();
  });

  it('JSON 但缺 code 字段返回 null', async () => {
    // 用 pako deflate 一个合法 JSON（无 code），decode 应拒绝
    const pako = await import('pako');
    const json = JSON.stringify({ cfg: defaultState.cfg });
    const bytes = pako.deflate(json);
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    const hash = btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodeState('#' + hash)).toBeNull();
  });
});

describe('decodeState cfg 白名单（恶意 hash 防御）', () => {
  const roundtripCfg = async (cfgPatch: unknown) => {
    const pako = await import('pako');
    const json = JSON.stringify({ code: 'graph TB\n  A --> B\n', cfg: cfgPatch });
    const bytes = pako.deflate(json);
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    const hash = btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return decodeState('#' + hash)!.cfg;
  };

  it('合法 cfg 字段保留', async () => {
    const cfg = await roundtripCfg({ preset: 'nord', renderer: 'elk', nodeSpacing: 77 });
    expect(cfg.preset).toBe('nord');
    expect(cfg.renderer).toBe('elk');
    expect(cfg.nodeSpacing).toBe(77);
  });

  it('未知字段被丢弃', async () => {
    const cfg = await roundtripCfg({ evilInjected: '<script>xss</script>', preset: 'nord' });
    expect((cfg as unknown as Record<string, unknown>).evilInjected).toBeUndefined();
  });

  it('枚举字段的非法值回退默认（不透传任意字符串）', async () => {
    const cfg = await roundtripCfg({ renderer: 'evil-renderer', mermaidTheme: 'EVIL' });
    expect(cfg.renderer).toBe('elk'); // defaultUiConfig.renderer
    expect(cfg.mermaidTheme).toBe('base');
  });

  it('数字字段非法值（NaN 字符串/超范围）回退默认', async () => {
    const cfg = await roundtripCfg({ nodeSpacing: 'not-a-number', fontSize: 99999 });
    expect(cfg.nodeSpacing).toBe(defaultState.cfg.nodeSpacing);
    expect(cfg.fontSize).toBe(defaultState.cfg.fontSize);
  });

  it('extraThemeVariables 只保留浅层 string/number/boolean', async () => {
    const cfg = await roundtripCfg({
      extraThemeVariables: {
        okString: '#ff0000',
        okNumber: 42,
        okBool: true,
        evilObject: { deep: 'payload' },
        evilArray: ['x'],
      },
    });
    expect(cfg.extraThemeVariables.okString).toBe('#ff0000');
    expect(cfg.extraThemeVariables.okNumber).toBe(42);
    expect(cfg.extraThemeVariables.okBool).toBe(true);
    expect(cfg.extraThemeVariables.evilObject).toBeUndefined();
    expect(cfg.extraThemeVariables.evilArray).toBeUndefined();
  });

  it('Whiteboard 点阵和笔触可分享，非法值安全回退', async () => {
    const cfg = await roundtripCfg({ backgroundPattern: 'dots', handDrawnStrokeWidth: 1.8 });
    expect(cfg.backgroundPattern).toBe('dots');
    expect(cfg.handDrawnStrokeWidth).toBe(1.8);

    const fallback = await roundtripCfg({
      backgroundPattern: '<svg onload="alert(1)">',
      handDrawnStrokeWidth: 100,
    });
    expect(fallback.backgroundPattern).toBe('none');
    expect(fallback.handDrawnStrokeWidth).toBe(1.3);
  });

  it('cfg 整体不是对象时回退完整默认配置', async () => {
    const cfg = await roundtripCfg('evil-string-cfg');
    expect(cfg.preset).toBe(defaultState.cfg.preset);
  });
});
