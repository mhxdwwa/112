/* 教室端本地状态页逻辑 */
(function () {
  const api = window.deskboardLocal;
  const $ = (id) => document.getElementById(id);

  function fmtTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, '0');
    return p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function renderList(list) {
    const box = $('list');
    list = list || [];
    $('count').textContent = list.length + ' 个';
    if (!list.length) {
      box.innerHTML = '<div class="empty">还没有打开的网页。控制端点「弹窗发送到电脑」后，网页会出现在这里。</div>';
      return;
    }
    box.innerHTML = list.map((it) => {
      const title = (it.title || it.url || '网页').replace(/[<>&"]/g, '');
      const url = String(it.url || '').replace(/[<>&"]/g, '');
      return '<div class="item">'
        + '<div class="ic">🌐</div>'
        + '<div class="meta">'
        + '<div class="t">' + title + '</div>'
        + '<div class="u">' + url + (it.openedAt ? ' · ' + fmtTime(it.openedAt) : '') + '</div>'
        + '</div>'
        + '<button class="btn danger" data-close="' + (it.id || '') + '">关闭</button>'
        + '</div>';
    }).join('');

    box.querySelectorAll('[data-close]').forEach((b) => {
      b.addEventListener('click', async () => {
        const id = b.getAttribute('data-close');
        b.disabled = true;
        try { await api.popupClose(id); } catch (e) {}
        refresh();
      });
    });
  }

  function renderConn(info) {
    if (!info) return;
    if (info.code) $('code').textContent = String(info.code).replace(/(\d{4})(\d{4})/, '$1 $2');
    const on = !!(info.joined || info.online);
    $('conn').className = 'pill ' + (on ? 'on' : 'off');
    $('connText').textContent = on ? '已连接控制端' : '重连中…';
  }

  async function refresh() {
    try {
      const info = await api.info();
      renderConn(info);
    } catch (e) {}
    try {
      const list = await api.popupList();
      renderList(list);
    } catch (e) {}
  }

  $('closeAll').addEventListener('click', async () => {
    if (!confirm('确定关闭全部传输网页吗？')) return;
    try { await api.popupCloseAll(); } catch (e) {}
    refresh();
  });
  $('refresh').addEventListener('click', refresh);
  $('setCode').addEventListener('click', async () => {
    const v = ($('newCode').value || '').trim();
    if (!/^\d{8}$/.test(v)) { alert('请输入 8 位数字连接码'); return; }
    try { await api.setCode(v); } catch (e) {}
    $('newCode').value = '';
    refresh();
  });

  if (api) {
    // 主进程 popupChanged 推过来的是数组本身；兼容 {list:[]} 的旧格式
    api.on('popupChanged', (payload) => renderList(
      Array.isArray(payload) ? payload : (payload && payload.list)
    ));
    api.on('connChanged', (payload) => renderConn(payload));
  }
  refresh();
})();
