/* Easy Mermaid 教程站交互增强：语言切换、目录、代码复制、阅读进度与上下篇 */
(() => {
  'use strict';

  const isZh = document.documentElement.lang.toLowerCase().startsWith('zh');
  const L = isZh
    ? {
        skip: '跳到正文',
        toc: '本页目录',
        copy: '复制',
        copied: '已复制',
        copyCode: '复制代码',
        linkHeading: '链接到本节',
        tableRegion: '表格，可横向滚动',
        tutorial: '教程',
        readTime: '约 {n} 分钟阅读',
        updated: '更新于 {date}',
        prev: '上一篇',
        next: '下一篇',
        pager: '教程导航',
      }
    : {
        skip: 'Skip to content',
        toc: 'On this page',
        copy: 'Copy',
        copied: 'Copied',
        copyCode: 'Copy code',
        linkHeading: 'Link to this section',
        tableRegion: 'Table, scroll horizontally',
        tutorial: 'Tutorial',
        readTime: '{n} min read',
        updated: 'Updated {date}',
        prev: 'Previous',
        next: 'Next',
        pager: 'Tutorial navigation',
      };

  const header = document.querySelector('.site-header');
  const main = document.querySelector('main.wrap');
  const article = document.querySelector('article');

  // ===== 跳转正文 & 语言切换 =====
  if (main) {
    main.id = 'main-content';
    main.setAttribute('tabindex', '-1');
    const skip = document.createElement('a');
    skip.className = 'skip-link';
    skip.href = '#main-content';
    skip.textContent = L.skip;
    document.body.insertBefore(skip, document.body.firstChild);
  }

  const path = location.pathname;
  const target = isZh
    ? path.replace(/(^|\/)tutorials(\/|$)/, '$1en/tutorials$2')
    : path.replace(/(^|\/)en\/tutorials(\/|$)/, '$1tutorials$2');

  if (header && target !== path) {
    const lang = document.createElement('a');
    lang.className = 'lang-switch';
    lang.href = target;
    lang.setAttribute('aria-label', isZh ? 'Switch to English' : '切换到中文');
    lang.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"></path></svg><span></span>';
    lang.querySelector('span').textContent = isZh ? 'EN' : '中文';
    const cta = header.querySelector('.nav-cta');
    const hwrap = header.querySelector('.wrap');
    if (hwrap) {
      if (cta) hwrap.insertBefore(lang, cta);
      else hwrap.appendChild(lang);
    }
    document.querySelectorAll('.site-footer a').forEach((a) => {
      const t = (a.textContent || '').trim();
      if ((isZh && /^English$/i.test(t)) || (!isZh && /^(中文|简体中文)$/.test(t))) {
        a.href = target;
      }
    });
  }

  let headings = [];
  let tocLinks = [];

  if (!article || !main) {
    initHeader(false);
    return;
  }

  // ===== 中文排印修正：正文里的半角 , : ; ? ! 改成全角标点（代码块除外） =====
  const polishCjkPunctuation = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || parent.closest('pre, code, script, style, textarea')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let node;
    while ((node = walker.nextNode())) {
      const text = node.nodeValue || '';
      const next = text
        .replace(/([\u4e00-\u9fff])\s*,\s*/g, '$1，')
        .replace(/([\u4e00-\u9fff])\s*:\s*/g, '$1：')
        .replace(/([\u4e00-\u9fff])\s*;\s*/g, '$1；')
        .replace(/([\u4e00-\u9fff])\s*\?\s*/g, '$1？')
        .replace(/([\u4e00-\u9fff])\s*!\s*/g, '$1！');
      if (next !== text) node.nodeValue = next;
    }
  };
  if (isZh) polishCjkPunctuation(article);

  // ===== 文章元信息：阅读时长 / 更新时间 =====
  const articleText = article.textContent || '';
  const cjk = (articleText.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = (articleText.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length;
  const minutes = Math.max(1, Math.round(cjk / 220 + words / 200));

  let modified = '';
  document.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
    try {
      const data = JSON.parse(s.textContent || '');
      const nodes = Array.isArray(data) ? data : data['@graph'] ? data['@graph'] : [data];
      nodes.forEach((n) => {
        if (n && typeof n.dateModified === 'string' && !modified) modified = n.dateModified.slice(0, 10);
      });
    } catch (e) {
      /* 忽略非法 JSON-LD */
    }
  });

  const meta = document.createElement('div');
  meta.className = 'article-meta';
  const pill = document.createElement('span');
  pill.className = 'meta-pill';
  pill.textContent = L.tutorial;
  meta.appendChild(pill);
  const read = document.createElement('span');
  read.textContent = L.readTime.replace('{n}', String(minutes));
  meta.appendChild(read);
  if (modified) {
    const sep = document.createElement('span');
    sep.className = 'meta-sep';
    sep.setAttribute('aria-hidden', 'true');
    sep.textContent = '·';
    meta.appendChild(sep);
    const upd = document.createElement('span');
    upd.textContent = L.updated.replace('{date}', modified);
    meta.appendChild(upd);
  }
  article.insertBefore(meta, article.firstChild);

  // ===== 目录 & 标题锚点 =====
  const rawHeadings = Array.from(article.querySelectorAll('h2'));
  const tocNames = rawHeadings.map((h) => {
    const raw = (h.textContent || '').replace(/\s+/g, ' ').trim();
    let label = raw.replace(/^(\d+[.、]|[一二三四五六七八九十]+、)\s*/, '');
    const parts = label.split(/\s*[—–]{1,2}\s*|\s*[:：]\s*/);
    if (parts[0] && parts[0].trim().length >= 2) label = parts[0].trim();
    return label || raw;
  });

  if (rawHeadings.length >= 2) {
    rawHeadings.forEach((h, i) => {
      if (!h.id) h.id = 'section-' + (i + 1);
      const link = document.createElement('a');
      link.className = 'heading-link';
      link.href = '#' + h.id;
      link.textContent = '#';
      link.setAttribute('aria-label', L.linkHeading);
      h.appendChild(link);
    });

    const makeList = () => {
      const ol = document.createElement('ol');
      rawHeadings.forEach((h, i) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = '#' + h.id;
        a.textContent = tocNames[i];
        li.appendChild(a);
        ol.appendChild(li);
      });
      return ol;
    };

    const aside = document.createElement('aside');
    aside.className = 'toc';
    aside.setAttribute('aria-label', L.toc);
    const title = document.createElement('div');
    title.className = 'toc-title';
    title.textContent = L.toc;
    aside.appendChild(title);
    aside.appendChild(makeList());
    main.appendChild(aside);
    tocLinks = Array.from(aside.querySelectorAll('a'));
    headings = rawHeadings;

    const mobile = document.createElement('details');
    mobile.className = 'toc-mobile';
    const summary = document.createElement('summary');
    summary.textContent = L.toc;
    mobile.appendChild(summary);
    mobile.appendChild(makeList());
    main.insertBefore(mobile, article);
    mobile.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('a')) mobile.open = false;
    });
  }

  // ===== 表格横向滚动容器 =====
  article.querySelectorAll('table').forEach((table) => {
    if (table.parentElement && table.parentElement.classList.contains('table-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', L.tableRegion);
    table.parentNode.insertBefore(wrap, table);
    wrap.appendChild(table);
  });

  // ===== 代码块复制按钮 =====
  article.querySelectorAll('pre').forEach((pre) => {
    if (pre.parentElement && pre.parentElement.classList.contains('code-shell')) return;
    const shell = document.createElement('div');
    shell.className = 'code-shell';
    pre.parentNode.insertBefore(shell, pre);
    shell.appendChild(pre);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.setAttribute('aria-label', L.copyCode);
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path></svg><span></span>';
    const label = btn.querySelector('span');
    label.textContent = L.copy;
    btn.setAttribute('aria-live', 'polite');

    let timer = null;
    btn.addEventListener('click', async () => {
      const code = pre.querySelector('code') ? pre.querySelector('code').textContent || '' : pre.textContent || '';
      try {
        await navigator.clipboard.writeText(code);
      } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = code;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      label.textContent = L.copied;
      btn.classList.add('done');
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        label.textContent = L.copy;
        btn.classList.remove('done');
      }, 1600);
    });
    shell.appendChild(btn);
  });

  // ===== 上一篇 / 下一篇 =====
  const ROUTES = [
    { slug: 'mermaid-syntax', zh: '语法速查表：7 种图表写法', en: 'Syntax cheatsheet: 7 diagram types' },
    { slug: 'mermaid-themes', zh: '主题画廊：13 套预设对比', en: 'Theme gallery: all 13 presets' },
    { slug: 'mermaid-export', zh: '导出指南：PNG / SVG 怎么选', en: 'Export guide: PNG vs SVG' },
    { slug: 'mermaid-diagram-types', zh: '图表专题：时序、甘特与类图', en: 'Diagram guide: sequence, gantt & class' },
  ];
  const segs = path.replace(/\/+$/, '').split('/');
  const slug = segs[segs.length - 1];
  const index = ROUTES.findIndex((r) => r.slug === slug);
  if (index >= 0) {
    const nav = document.createElement('nav');
    nav.className = 'pager';
    nav.setAttribute('aria-label', L.pager);
    const add = (route, cls, label) => {
      const a = document.createElement('a');
      a.className = cls;
      a.href = '../' + route.slug + '/';
      const l = document.createElement('span');
      l.className = 'pager-label';
      l.textContent = label;
      const t = document.createElement('span');
      t.className = 'pager-title';
      t.textContent = isZh ? route.zh : route.en;
      a.appendChild(l);
      a.appendChild(t);
      nav.appendChild(a);
    };
    if (index > 0) add(ROUTES[index - 1], 'prev', L.prev);
    if (index < ROUTES.length - 1) add(ROUTES[index + 1], 'next', L.next);
    if (nav.children.length > 0) article.appendChild(nav);
  }

  // ===== 图表呈现：深色预设换深色衬底，超宽甘特图保持可读宽度并横向滚动 =====
  const DARK_FIGURE = /(gallery-(?:dark|cyberpunk|tokyo-night|catppuccin|nord|dracula)|sequence-tokyo-night|class-dracula)\.svg/i;
  article.querySelectorAll('figure img').forEach((img) => {
    const src = img.getAttribute('src') || '';
    const fig = img.closest('figure');
    if (fig && DARK_FIGURE.test(src)) fig.setAttribute('data-dark', '');
    const classify = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0 && img.naturalWidth / img.naturalHeight > 7) {
        img.classList.add('fig-wide');
      }
    };
    if (img.complete) classify();
    else img.addEventListener('load', classify, { once: true });
  });

  initHeader(true);

  // ===== 头部阴影 / 阅读进度 / 目录高亮 =====
  function initHeader(hasArticle) {
    if (!header) return;
    let ticking = false;
    const update = () => {
      header.classList.toggle('scrolled', window.scrollY > 6);
      if (hasArticle) {
        const rect = article.getBoundingClientRect();
        const top = rect.top + window.scrollY;
        const start = top - 100;
        const end = Math.max(start + 1, top + rect.height - window.innerHeight + 160);
        const p = Math.min(1, Math.max(0, (window.scrollY - start) / (end - start)));
        header.style.setProperty('--read-progress', (p * 100).toFixed(1) + '%');
        if (tocLinks.length) {
          let active = 0;
          headings.forEach((h, i) => {
            if (h.getBoundingClientRect().top <= 132) active = i;
          });
          tocLinks.forEach((a, i) => a.classList.toggle('active', i === active));
        }
      }
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();
  }
})();
