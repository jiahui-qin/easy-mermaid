/* 教程页脚本:给每个代码块加复制按钮(文案跟随页面 lang) */
const COPY_LABEL = document.documentElement.lang === 'zh-CN' ? '复制' : 'Copy';
const COPIED_LABEL = document.documentElement.lang === 'zh-CN' ? '已复制 ✓' : 'Copied ✓';

document.querySelectorAll('article pre').forEach((pre) => {
  const btn = document.createElement('button');
  btn.className = 'copy-btn';
  btn.type = 'button';
  btn.textContent = COPY_LABEL;
  btn.addEventListener('click', async () => {
    const code = pre.querySelector('code')?.textContent ?? pre.textContent;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // 剪贴板不可用时的兜底
      const ta = document.createElement('textarea');
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    btn.textContent = COPIED_LABEL;
    btn.classList.add('done');
    setTimeout(() => {
      btn.textContent = COPY_LABEL;
      btn.classList.remove('done');
    }, 1600);
  });
  pre.appendChild(btn);
});
