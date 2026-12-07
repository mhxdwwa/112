'use strict';

/**
 * 示例数据（首次启动时写入用户配置目录，之后可在「设置」里随时修改）
 * - bell：作息时间表（只有上课节次），id 用于课表定位；休息段（大课间/午休）不在此列、也不显示
 * - timetable：按星期几（1=周一 … 7=周日）列出当天课程，p 对应 bell.id
 */
module.exports = {
  school: '九圩中学',
  className: '25班',
  semesterStart: '2026-09-01',
  dutyStartDate: '2026-09-01',

  autoStart: true,     // 开机自动启动（默认开）
  webPort: 7788,       // 网页控制台端口：http://127.0.0.1:7788/

  // 远程控制（教室连接码）
  sync: {
    enabled: true,     // 开启后，知道连接码的人就能远程修改本机看板
    remoteEdit: true,  // 是否允许远程改内容（关掉后只能本机控制台改）
    custom: '',        // 自定义连接码（8 位数字，填了就优先用它）
    locked: '',        // 首次按硬件算出后自动锁定，硬件有变动也不会突然变码
    voice: true,       // 喊话时同时语音播报
    voiceRate: 1       // 语速（0.6 ~ 1.6，1 为正常）
  },

  appearance: {
    renderMode: 'wallpaper',  // wallpaper=整屏画成桌面壁纸（默认，桌面无窗口）| window=贴在桌面层的窗口
    wallpaperBg: 'solid',     // solid=纯色底 | photo=保留当前照片壁纸垫底
    side: 'right',        // left | right（仅侧边栏模式）
    layout: 'full',       // full=铺满整屏 | column=侧边栏；壁纸模式下恒为 full
    width: 560,           // 侧边栏宽度(px)
    theme: 'ivory',       // ivory|mist|paper|sage|graphite|midnight|forest|cocoa
    font: 'hei',          // hei 雅黑 | song 宋体 | kai 楷体 | yuan 幼圆
    accent: '#2f6d8f',
    density: 'normal',    // compact | normal | comfy
    boardTemplate: 'compact', // compact=紧凑版（新）| classic=经典版（1.3.7 原版排版）
    fontScale: 1,         // 看板字号倍率（0.8 ~ 1.6）
    wallpaperImage: '',   // ''=不用图片 | geometry|sunrise|bluesky=内置模板 | custom=自己上传
    wallpaperAlpha: 45,   // 背景图浓度：0=几乎纯主题色，100=照片最接近原图
    cardAlpha: 100,       // 面板透明度：0=面板几乎全透明，100=面板最实（默认保持原样）
    secInk: {},           // 各板块文字颜色：{ courses:'#rrggbb', ... }，空 = 全部跟随主题
    moduleOrder: ['courses', 'notices', 'duty'],  // 看板板块顺序（自定义板块为 cm:<id>）
    moduleHidden: {},     // 隐藏的板块，如 { notices: true }
    clickThrough: false,  // 鼠标穿透（仅窗口模式有意义）
    avoidIcons: true,     // 自动避开桌面图标，内容排到空白带
    showSeconds: true
  },

  bell: [
    { id: 1,  name: '早读',   start: '07:30', end: '07:50' },
    { id: 2,  name: '第1节', start: '08:00', end: '08:45' },
    { id: 3,  name: '第2节', start: '09:00', end: '09:45' },
    { id: 4,  name: '第3节', start: '10:15', end: '11:00' },
    { id: 5,  name: '第4节', start: '11:15', end: '12:00' },
    { id: 6,  name: '第5节', start: '14:30', end: '15:15' },
    { id: 7,  name: '第6节', start: '15:30', end: '16:15' },
    { id: 8,  name: '第7节', start: '16:30', end: '17:15' },
    { id: 9,  name: '第8节', start: '18:40', end: '19:20' },
    { id: 10, name: '晚自习1', start: '19:30', end: '20:10' },
    { id: 11, name: '晚自习2', start: '20:20', end: '21:00' },
    { id: 12, name: '第11节', start: '21:10', end: '21:50' }
  ],

  // 课时时间段固定设置（分日）：key 为星期几（1=周一 … 7=周日），内层 key 为 bell.id。
  // 某天某节没设置 = 那天该节不排课（不显示时间）；整天平没设置才退回 bell 的兜底时间。
  // 默认：周一~周四、周六、周日 都是同样的 12 节；周五只上到第 6 节且下午时间不同。
  dayTimes: {
    '1': { 1: { start: '07:30', end: '07:50' }, 2: { start: '08:00', end: '08:45' }, 3: { start: '09:00', end: '09:45' }, 4: { start: '10:15', end: '11:00' }, 5: { start: '11:15', end: '12:00' }, 6: { start: '14:30', end: '15:15' }, 7: { start: '15:30', end: '16:15' }, 8: { start: '16:30', end: '17:15' }, 9: { start: '18:40', end: '19:20' }, 10: { start: '19:30', end: '20:10' }, 11: { start: '20:20', end: '21:00' }, 12: { start: '21:10', end: '21:50' } },
    '2': { 1: { start: '07:30', end: '07:50' }, 2: { start: '08:00', end: '08:45' }, 3: { start: '09:00', end: '09:45' }, 4: { start: '10:15', end: '11:00' }, 5: { start: '11:15', end: '12:00' }, 6: { start: '14:30', end: '15:15' }, 7: { start: '15:30', end: '16:15' }, 8: { start: '16:30', end: '17:15' }, 9: { start: '18:40', end: '19:20' }, 10: { start: '19:30', end: '20:10' }, 11: { start: '20:20', end: '21:00' }, 12: { start: '21:10', end: '21:50' } },
    '3': { 1: { start: '07:30', end: '07:50' }, 2: { start: '08:00', end: '08:45' }, 3: { start: '09:00', end: '09:45' }, 4: { start: '10:15', end: '11:00' }, 5: { start: '11:15', end: '12:00' }, 6: { start: '14:30', end: '15:15' }, 7: { start: '15:30', end: '16:15' }, 8: { start: '16:30', end: '17:15' }, 9: { start: '18:40', end: '19:20' }, 10: { start: '19:30', end: '20:10' }, 11: { start: '20:20', end: '21:00' }, 12: { start: '21:10', end: '21:50' } },
    '4': { 1: { start: '07:30', end: '07:50' }, 2: { start: '08:00', end: '08:45' }, 3: { start: '09:00', end: '09:45' }, 4: { start: '10:15', end: '11:00' }, 5: { start: '11:15', end: '12:00' }, 6: { start: '14:30', end: '15:15' }, 7: { start: '15:30', end: '16:15' }, 8: { start: '16:30', end: '17:15' }, 9: { start: '18:40', end: '19:20' }, 10: { start: '19:30', end: '20:10' }, 11: { start: '20:20', end: '21:00' }, 12: { start: '21:10', end: '21:50' } },
    // 周五：只上到第 6 节，下午时间不同
    '5': { 1: { start: '07:30', end: '07:50' }, 2: { start: '08:00', end: '08:45' }, 3: { start: '09:00', end: '09:45' }, 4: { start: '10:15', end: '11:00' }, 5: { start: '11:15', end: '12:00' }, 6: { start: '13:30', end: '14:15' }, 7: { start: '14:30', end: '15:15' } },
    // 周六：与周一~周四相同（12 节）
    '6': { 1: { start: '07:30', end: '07:50' }, 2: { start: '08:00', end: '08:45' }, 3: { start: '09:00', end: '09:45' }, 4: { start: '10:15', end: '11:00' }, 5: { start: '11:15', end: '12:00' }, 6: { start: '14:30', end: '15:15' }, 7: { start: '15:30', end: '16:15' }, 8: { start: '16:30', end: '17:15' }, 9: { start: '18:40', end: '19:20' }, 10: { start: '19:30', end: '20:10' }, 11: { start: '20:20', end: '21:00' }, 12: { start: '21:10', end: '21:50' } },
    // 周日：与周一~周四相同（12 节）
    '7': { 1: { start: '07:30', end: '07:50' }, 2: { start: '08:00', end: '08:45' }, 3: { start: '09:00', end: '09:45' }, 4: { start: '10:15', end: '11:00' }, 5: { start: '11:15', end: '12:00' }, 6: { start: '14:30', end: '15:15' }, 7: { start: '15:30', end: '16:15' }, 8: { start: '16:30', end: '17:15' }, 9: { start: '18:40', end: '19:20' }, 10: { start: '19:30', end: '20:10' }, 11: { start: '20:20', end: '21:00' }, 12: { start: '21:10', end: '21:50' } }
  },

  // 课程表（按学勤管家班级真实课表设为默认；p 对应 bell.id）：
  // 周一~周四白课+晚自习，周五只上到第4节（第5节起无课），
  // 周六全是自习不显示课程名，周日晚自习为数学。
  // 默认课表（全站统一模板）。没被老师改过的电脑都用这份；
  // 通过连接码改过之后就以改的为准，点「恢复示例数据」再回到这份。
  // p = bell.id（1 早读 / 2~9 第一节~第八节 / 10 晚自习1 / 11 晚自习2）
  timetable: {
    '1': [
      { p: 2, s: '语文' }, { p: 3, s: '英语' }, { p: 4, s: '美术' }, { p: 5, s: '数学' },
      { p: 6, s: '地理' }, { p: 7, s: '自习' }, { p: 8, s: '班会' }, { p: 9, s: '自习' },
      { p: 10, s: '生物' }, { p: 11, s: '地理' }
    ],
    '2': [
      { p: 1, s: '数学' }, { p: 2, s: '英语' }, { p: 3, s: '物理' }, { p: 4, s: '音乐' },
      { p: 5, s: '数学' }, { p: 6, s: '语文' }, { p: 7, s: '语文' }, { p: 8, s: '道法' },
      { p: 9, s: '自习' }, { p: 10, s: '数学' }, { p: 11, s: '数学' }
    ],
    '3': [
      { p: 1, s: '物理' }, { p: 2, s: '语文' }, { p: 3, s: '数学' }, { p: 4, s: '生物' },
      { p: 5, s: '英语' }, { p: 6, s: '历史' }, { p: 7, s: '地理' }, { p: 8, s: '体育' },
      { p: 9, s: '自习' }, { p: 10, s: '历史' }, { p: 11, s: '物理' }
    ],
    '4': [
      { p: 1, s: '历史' }, { p: 2, s: '道法' }, { p: 3, s: '语文' }, { p: 4, s: '生物' },
      { p: 5, s: '英语' }, { p: 6, s: '信息' }, { p: 7, s: '物理' }, { p: 8, s: '数学' },
      { p: 9, s: '自习' }
    ],
    '5': [
      { p: 1, s: '生物' }, { p: 2, s: '物理' }, { p: 3, s: '英语' }, { p: 4, s: '语文' },
      { p: 5, s: '数学' }, { p: 6, s: '历史' }, { p: 7, s: '体育' }
    ],
    '7': [
      { p: 9,  s: '英语' },
      { p: 10, s: '英语' },
      { p: 11, s: '英语' }
    ]
  },

  // 课表模板版本号：升级后如果这台电脑的课表从没被改过，会自动换成上面这份
  timetableVersion: 6,

  // 值日类型：每种类型各自按天轮换，可自由增删（如宿舍值日、清洁区值日）
  //  - id      类型标识（临时指定按它归档，建好别改）
  //  - name    类型名称，看板上显示
  //  - startDate 轮换起始日，留空则用上面的 dutyStartDate
  //  - groups  轮换组；某组成员为空时该类型不会出现在看板上
  dutyTypes: [
    {
      id: 'class',
      name: '班级值日',
      startDate: '',
      mode: 'rotate',
      skipWeekends: true,
      groups: [
        { name: 'A组', members: ['陈雨桐', '林一鸣'] },
        { name: 'B组', members: ['赵子涵', '周嘉禾'] },
        { name: 'C组', members: ['吴思远', '徐若曦'] },
        { name: 'D组', members: ['孙浩宇', '何清和'] },
        { name: 'E组', members: ['郑晓彤', '马逸凡'] }
      ]
    },
    {
      // 清洁区（班级卫生区）：固定分工，各区域每天都做
      id: 'area',
      name: '清洁区值日',
      startDate: '',
      mode: 'fixed',
      skipWeekends: true,
      groups: [
        { name: '教学楼A区', members: [] },
        { name: '教学楼B区', members: [] },
        { name: '操场', members: [] }
      ]
    },
    {
      // 宿舍值日：4 个宿舍每天都做，每个宿舍内部再分组按天轮流（subs）
      id: 'dorm',
      name: '宿舍值日',
      startDate: '',
      mode: 'dorm',
      skipWeekends: true,
      groups: [
        { name: '1栋301', members: [], subs: [{ name: 'A组', members: [] }, { name: 'B组', members: [] }] },
        { name: '1栋302', members: [], subs: [{ name: 'A组', members: [] }, { name: 'B组', members: [] }] },
        { name: '1栋303', members: [], subs: [{ name: 'A组', members: [] }, { name: 'B组', members: [] }] },
        { name: '1栋304', members: [], subs: [{ name: 'A组', members: [] }, { name: 'B组', members: [] }] }
      ]
    }
  ],

  // 临时指定（覆盖某天的轮换结果）：{ 类型id: { '2026-10-26': ['张三', '李四'] } }
  dutyOverrides: {},

  // 考试模式：在「班级桌面管理 → 考试模式」里设好后点「发布」，
  // 教室电脑会弹出一个始终置顶的考试计时器网页窗口（按下面设好的时间倒计时），
  // 点「结束考试」关闭；桌面看板本身不受影响
  exam: {
    enabled: false,
    school: '',
    subject: '',
    start: '',        // HH:MM
    end: '',          // HH:MM
    publishedAt: 0
  },

  // 倒计时板块（桌面看板上的「距离中考仅有 N 天」）
  // 只写 M 月 D 日，年份自动取「下一次」——今年的这天过了就按明年算，每年不用改。
  countdown: {
    enabled: true,
    title: '距离中考仅有',
    month: 6,
    day: 24,
    unit: '天'
  },

  notices: [
    { text: '10/26 起执行冬季作息：早读到校 7:20，放学 17:20。', pinned: true },
    { text: '本周三第 6 节召开班会，主题「期中复习动员」，请提前写好学习计划表。', pinned: false },
    { text: '值日生放学前完成讲台、黑板槽与窗台清洁，垃圾送至东侧回收点。', pinned: false },
    { text: '11/09 - 11/10 期中考试，考务安排见班级公告栏。', pinned: false }
  ],

  specialDays: {
    '2026-11-06': '校运动会',
    '2026-11-09': '期中考试 · 第 1 天',
    '2026-11-10': '期中考试 · 第 2 天'
  }
};
