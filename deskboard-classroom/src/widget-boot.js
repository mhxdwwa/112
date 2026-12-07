'use strict';
/* 双模板加载器：按配置选择「紧凑版」或「经典版（1.3.7）」的样式与脚本。
   必须是外部文件 —— widget.html 的 CSP 只允许 self 脚本，内联脚本会被拦。
   模板由主进程在加载 widget.html 时通过 ?tpl= 查询参数指定；
   查询参数缺失时兜底读配置，再不行就紧凑版。 */
(function () {
  const link = document.getElementById('tplcss');

  const apply = (tpl) => {
    const classic = tpl === 'classic';
    if (link) link.href = classic ? 'widget-classic.css' : 'widget.css';
    const s = document.createElement('script');
    s.src = classic ? 'widget-classic.js' : 'widget.js';
    document.body.appendChild(s);
  };

  let tpl = '';
  try {
    tpl = new URLSearchParams(location.search).get('tpl') || '';
  } catch (e) { /* ignore */ }
  if (tpl === 'classic' || tpl === 'compact') { apply(tpl); return; }

  // 兜底：查询参数没有就问一次配置
  try {
    window.deskboard.getConfig().then((cfg) => {
      apply((cfg && cfg.appearance && cfg.appearance.boardTemplate === 'classic')
        ? 'classic' : 'compact');
    }).catch(() => apply('compact'));
  } catch (e) { apply('compact'); }
})();
