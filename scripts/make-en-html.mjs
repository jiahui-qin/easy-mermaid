/**
 * 构建后处理:基于 dist/index.html 生成英文版入口 dist/en/index.html。
 *
 * 两个入口共用同一份 JS/CSS 资源(绝对路径引用,放子目录不影响加载),
 * 区别只在 <html lang>、title/meta/OG/JSON-LD 等对爬虫可见的部分。
 * hreflang 块两页完全一致(绝对 URL),无需改动。
 *
 * 应用运行时通过 i18n 的 localeFromPath() 感知 /en/ 路径并默认英文 UI。
 * 每条替换必须命中恰好一次,否则构建失败——避免模板改动后悄悄生成残缺页面。
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'dist', 'index.html');
let html = readFileSync(src, 'utf8');

const SITE = 'https://mermaid.fatezero.tech';

const EN_JSONLD = `  <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      "name": "Easy Mermaid",
      "alternateName": "Mermaid Beautifier",
      "url": "${SITE}/en/",
      "applicationCategory": "DeveloperApplication",
      "operatingSystem": "Any",
      "inLanguage": "en",
      "isAccessibleForFree": true,
      "description": "A browser-based Mermaid beautifier: 12 curated themes, vector zoom, PNG/JPG/SVG export and shareable links. Zero backend, no signup.",
      "featureList": [
        "12 curated Mermaid themes",
        "Vector zoom that stays sharp",
        "Export to PNG / JPG / SVG",
        "Share via link, no server involved"
      ],
      "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" }
    }
  </script>`;

/** 用正则替换,要求恰好命中一次 */
function replaceOnce(html, regex, replacement, label) {
  const matches = html.match(regex) ?? [];
  if (matches.length !== 1) {
    throw new Error(`make-en-html: expected exactly 1 match for ${label}, found ${matches.length}`);
  }
  return html.replace(regex, replacement);
}

html = replaceOnce(html, /<html lang="zh-CN">/, '<html lang="en">', 'html lang');
html = replaceOnce(
  html,
  /<title>[\s\S]*?<\/title>/,
  '<title>Mermaid Beautifier — 12 Themes, One Click. Export PNG/SVG Online | Easy Mermaid</title>',
  'title'
);
html = replaceOnce(
  html,
  /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
  '<meta\n      name="description"\n      content="Easy Mermaid is a browser-based Mermaid beautifier: 12 curated themes, vector zoom, PNG/JPG/SVG export and shareable links. Free, no signup — your diagrams never leave your browser."\n    />',
  'meta description'
);
html = replaceOnce(
  html,
  /<link rel="canonical" href="[^"]*" \/>/,
  `<link rel="canonical" href="${SITE}/en/" />`,
  'canonical'
);
html = replaceOnce(
  html,
  /<meta property="og:url" content="[^"]*" \/>/,
  `<meta property="og:url" content="${SITE}/en/" />`,
  'og:url'
);
html = replaceOnce(
  html,
  /<meta property="og:title" content="[^"]*" \/>/,
  '<meta property="og:title" content="Mermaid Beautifier — 12 Themes, One Click. Export PNG/SVG Online" />',
  'og:title'
);
html = replaceOnce(
  html,
  /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
  '<meta\n      property="og:description"\n      content="A browser-based Mermaid beautifier: 12 themes, vector zoom, PNG/JPG/SVG export, shareable links. Zero backend, no signup."\n    />',
  'og:description'
);
html = replaceOnce(
  html,
  /<meta property="og:image" content="[^"]*" \/>/,
  `<meta property="og:image" content="${SITE}/og-image-en.png" />`,
  'og:image'
);
html = replaceOnce(
  html,
  /<meta property="og:locale" content="[^"]*" \/>/,
  '<meta property="og:locale" content="en_US" />',
  'og:locale'
);
html = replaceOnce(
  html,
  /<meta name="twitter:title" content="[^"]*" \/>/,
  '<meta name="twitter:title" content="Mermaid Beautifier — Easy Mermaid" />',
  'twitter:title'
);
html = replaceOnce(
  html,
  /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
  '<meta\n      name="twitter:description"\n      content="12 Mermaid themes, one click. Export PNG/JPG/SVG online, share via link."\n    />',
  'twitter:description'
);
html = replaceOnce(
  html,
  /<meta name="twitter:image" content="[^"]*" \/>/,
  `<meta name="twitter:image" content="${SITE}/og-image-en.png" />`,
  'twitter:image'
);
html = replaceOnce(
  html,
  /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
  EN_JSONLD,
  'JSON-LD'
);

mkdirSync(join(root, 'dist', 'en'), { recursive: true });
writeFileSync(join(root, 'dist', 'en', 'index.html'), html, 'utf8');
console.log('make-en-html: wrote dist/en/index.html');
