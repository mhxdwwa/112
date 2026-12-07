'use strict';

/* ==========================================================================
   DeskBoard · 值日类型（主进程与控制台共用）

   值日从「只有一组轮换」升级为「多种值日类型各自轮换」：
     班级值日 / 宿舍值日 / 清洁区值日 …… 类型可以随意新增、删除、改名。

   配置形状：
     dutyTypes: [
       { id, name, startDate, groups: [ { name, members: [] } ] }
     ]
     dutyOverrides: { [类型id]: { '2026-10-26': ['张三'] } }   // 临时指定
     dutyStartDate: '2026-09-01'                              // 全局轮换起始日

   旧配置（dutyGroups + 扁平的 dutyOverrides）会自动迁移，不用手工处理。
   ========================================================================== */

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DutyUtil = api;
})(typeof self !== 'undefined' ? self : this, function () {

  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  const str = (v) => (v == null ? '' : String(v));

  function normMembers(v) {
    return (Array.isArray(v) ? v : []).map(str).filter(Boolean);
  }

  /* 宿舍这类「多处 × 每处内部再分组」的结构：
     groups[i] = { name:'1栋301', members:[整宿舍的人], subs:[ {name:'A组', members:[]} ] } */
  function normSubs(subs) {
    if (!Array.isArray(subs)) return [];
    return subs.map((s, i) => ({
      name: str(s && s.name) || ('第' + (i + 1) + '组'),
      members: normMembers(s && s.members)
    }));
  }

  function normGroups(groups) {
    if (!Array.isArray(groups)) return [];
    return groups.map((g) => ({
      name: str(g && g.name),
      members: normMembers(g && g.members),
      subs: normSubs(g && g.subs)
    }));
  }

  /* 把配置里的值日部分整理成统一形状（含旧配置迁移） */
  function normalizeDuty(c) {
    if (!c || typeof c !== 'object') return c;

    // 1) 值日类型
    //    mode: 'rotate' 按天轮换（班级值日）
    //          'fixed'  固定分工（清洁区：各区域每天都做，人员固定）
    //          'dorm'   多处 × 每处内部再轮流（宿舍：4 个宿舍每天都做，每个宿舍内部按组轮流）
    //    skipWeekends: 周末不安排值日（默认 true）
    const raw = Array.isArray(c.dutyTypes) ? c.dutyTypes : [];
    const used = Object.create(null);
    c.dutyTypes = raw.map((t, i) => {
      let id = str(t && t.id).trim();
      if (!id || /[.\s]/.test(id)) id = 'type' + (i + 1);
      let n = id, k = 1;
      while (used[n]) { n = id + '-' + (++k); }
      used[n] = true;
      const m = t && t.mode;
      return {
        id: n,
        name: str(t && t.name) || ('值日类型' + (i + 1)),
        startDate: str(t && t.startDate),
        mode: m === 'fixed' ? 'fixed' : (m === 'dorm' ? 'dorm' : 'rotate'),
        startGroup: Math.max(1, parseInt(t && t.startGroup, 10) || 1),
        skipWeekends: !(t && t.skipWeekends === false),
        groups: normGroups(t && t.groups)
      };
    });

    // 旧配置迁移：只有一个 dutyGroups → 第一个类型「班级值日」
    if (!c.dutyTypes.length && Array.isArray(c.dutyGroups) && c.dutyGroups.length) {
      c.dutyTypes = [{
        id: 'class',
        name: '班级值日',
        startDate: '',
        groups: normGroups(c.dutyGroups)
      }];
    }

    // 2) 临时指定：{ 类型id: { 日期: [人] } }
    const ov = (c.dutyOverrides && typeof c.dutyOverrides === 'object') ? c.dutyOverrides : {};
    const keys = Object.keys(ov);
    const firstId = (c.dutyTypes[0] && c.dutyTypes[0].id) || 'class';
    const next = {};
    let legacy = false;
    keys.forEach((k) => {
      if (DATE_RE.test(k)) { legacy = true; return; }
      next[k] = (ov[k] && typeof ov[k] === 'object') ? ov[k] : {};
    });
    if (legacy) {
      // 旧格式 { '2026-10-26': ['张三'] } → 归到第一个类型
      next[firstId] = next[firstId] || {};
      keys.forEach((k) => {
        if (!DATE_RE.test(k)) return;
        const list = Array.isArray(ov[k]) ? ov[k].map(str).filter(Boolean) : [];
        next[firstId][k] = list;
      });
    }
    Object.keys(next).forEach((tid) => {
      const days = next[tid] || {};
      Object.keys(days).forEach((d) => {
        if (!Array.isArray(days[d]) || !days[d].length) delete days[d];
      });
      if (!Object.keys(days).length) delete next[tid];
    });
    c.dutyOverrides = next;

    // 3) 兼容旧版桌面程序：把第一个类型的分组镜像回 dutyGroups
    c.dutyGroups = c.dutyTypes.length ? normGroups(c.dutyTypes[0].groups) : [];
    return c;
  }

  /* 读取用：不管配置是新是旧，都返回统一形状的类型列表 */
  function dutyTypesOf(c) {
    if (!c) return [];
    if (Array.isArray(c.dutyTypes) && c.dutyTypes.length) {
      return c.dutyTypes.map((t) => ({
        id: str(t && t.id),
        name: str(t && t.name),
        startDate: str(t && t.startDate),
        mode: (t && t.mode === 'fixed') ? 'fixed' : (t && t.mode === 'dorm' ? 'dorm' : 'rotate'),
        startGroup: Math.max(1, parseInt(t && t.startGroup, 10) || 1),
        skipWeekends: !(t && t.skipWeekends === false),
        groups: normGroups(t && t.groups)
      }));
    }
    if (Array.isArray(c.dutyGroups) && c.dutyGroups.length) {
      return [{ id: 'class', name: '班级值日', startDate: '', mode: 'rotate', skipWeekends: true, groups: normGroups(c.dutyGroups) }];
    }
    return [];
  }

  /* 某个值日类型在某天的临时指定名单 */
  function overridesOf(c, typeId) {
    const ov = (c && c.dutyOverrides) || {};
    const byType = (ov[typeId] && typeof ov[typeId] === 'object') ? ov[typeId] : null;
    if (byType) return byType;
    const flat = {};
    Object.keys(ov).forEach((k) => { if (DATE_RE.test(k)) flat[k] = ov[k]; });
    return flat;
  }

  return { normalizeDuty, dutyTypesOf, overridesOf, normGroups, DATE_RE };
});
