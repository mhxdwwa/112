/* ===== 角色系统 ===== */
/* ===== 职业定义（对应武器类型） ===== */
const CHARACTERS = [
  {
    id:'fighter', name:'格斗家', title:'手套宗师', weaponIdx:3, weaponType:'fist',
    desc:'拳套近身，迅捷无双，近战爆发型',
    pal:{skin:'#f0d9b8', cloth:'#4a2a5f', cloth2:'#2e1a3e', belt:'#ffcc33', hat:'#2a1a3e', pants:'#2e1a3e'},
    hp:5000, mp:80, atk:8, spd:280, crit:5,
    color:'#ffcc33',
    skillDesc:['冲拳', '升龙拳', '连环腿']
  },
  {
    id:'swordsman', name:'剑士', title:'宝剑宗师', weaponIdx:0, weaponType:'sword',
    desc:'十连剑气，普攻化剑齐发，近战均衡',
    pal:{skin:'#f0d9b8', cloth:'#1e3a5f', cloth2:'#122438', belt:'#ffd166', hat:'#0d1b2e', pants:'#122438'},
    hp:5000, mp:70, atk:10, spd:250, crit:3,
    color:'#9fe6ff',
    skillDesc:['剑开天门', '剑二十三', '万剑归宗', '独孤九剑', '诛仙剑阵', '剑来']
  },
  {
    id:'blademaster', name:'剑客', title:'大刀达人', weaponIdx:1, weaponType:'blade',
    desc:'大刀刚猛，一击必杀，高攻击型',
    pal:{skin:'#d8b48a', cloth:'#5f1e1e', cloth2:'#381212', belt:'#ffd166', hat:'#2e0d0d', pants:'#381212'},
    hp:5000, mp:60, atk:14, spd:220, crit:2,
    color:'#ff8a4a',
    skillDesc:['连斩', '烈焰斩', '瞬影斩']
  },
  {
    id:'spearman', name:'枪手', title:'长枪之王', weaponIdx:2, weaponType:'spear',
    desc:'长枪突进，范围攻击，中距离压制型',
    pal:{skin:'#e8c8a0', cloth:'#2a4a2a', cloth2:'#1a3a1a', belt:'#ffd96a', hat:'#1a2e1a', pants:'#1a3a1a'},
    hp:5000, mp:70, atk:11, spd:240, crit:4,
    color:'#ffd96a',
    skillDesc:['突刺', '旋风枪', '龙击炮', '百鸟朝凤枪', '暴雨梨花枪', '蓝银霸王枪']
  },
  {
    id:'alchemist', name:'炼药师', title:'百草行者', weaponIdx:4, weaponType:'herb',
    desc:'药露留地，毒火灼场，持续消耗',
    pal:{skin:'#f0d9b8', cloth:'#2a4a2a', cloth2:'#16301a', belt:'#7ed957', hat:'#1e3a20', pants:'#16301a'},
    hp:5000, mp:95, atk:9, spd:258, crit:4,
    color:'#7ed957',
    skillDesc:['青囊掷露', '藤缠百草', '七毒噬骨', '九花玉露丸', '千蛛万毒手', '神农百草·万物归毒']
  },
  {
    id:'mountaineer', name:'撼山者', title:'开山力士', weaponIdx:5, weaponType:'axe',
    desc:'巨斧开山，一击撼岳，超高爆发型',
    pal:{skin:'#d8b48a', cloth:'#5a3a1a', cloth2:'#3a2408', belt:'#ffb04a', hat:'#2e1e0a', pants:'#3a2408'},
    hp:5000, mp:80, atk:14, spd:205, crit:2,
    color:'#ffb04a',
    skillDesc:['劈山式', '三板斧', '旋风斧', '力劈华山', '刑天舞干戚', '盘古开天']
  },
  {
    id:'talismanist', name:'符咒师', title:'黄符道人', weaponIdx:6, weaponType:'talisman',
    desc:'符纸引雷；练习模式技能克制将臣+30%、鬼王/妖圣+20%',
    pal:{skin:'#e8c8a0', cloth:'#3a3a5a', cloth2:'#20203a', belt:'#ffe066', hat:'#1a1a2e', pants:'#20203a'},
    hp:5000, mp:100, atk:11, spd:262, crit:5,
    color:'#ffe066',
    skillDesc:['定身符', '五雷符', '万符朝宗', '神剑御雷真诀', '急急如律令', '万鬼符阵']
  },
  {
    id:'danmaster', name:'丹道师', title:'炉火真君', weaponIdx:7, weaponType:'cauldron',
    desc:'丹火灼敌，连击化烈火，攻守自如',
    pal:{skin:'#f0d9b8', cloth:'#6a2a1a', cloth2:'#3a1208', belt:'#ff7a4a', hat:'#2e1208', pants:'#3a1208'},
    hp:5000, mp:88, atk:12, spd:230, crit:3,
    color:'#ff7a4a',
    skillDesc:['掷鼎', '鼎镇山河', '三昧金丹', '九转金丹', '九丹神火罩', '八卦炉·炼天煮海']
  },
  {
    id:'zither', name:'琴师', title:'弦上仙音', weaponIdx:8, weaponType:'zither',
    desc:'记谱弹音，按完结算，按错可弃谱',
    pal:{skin:'#f0d9b8', cloth:'#5a3a7a', cloth2:'#3a2454', belt:'#c9a2ff', hat:'#2e1a3e', pants:'#3a2454'},
    hp:5000, mp:105, atk:10, spd:255, crit:4,
    color:'#b388ff',
    skillDesc:['高山流水', '余音绕梁', '十面埋伏', '阳春白雪', '胡笳十八拍', '广陵散']
  },
  {
    id:'shadow', name:'影刃', title:'暗影猎手', weaponIdx:9, weaponType:'shadow',
    desc:'潜行隐身，破隐必暴，暴击收割',
    pal:{skin:'#e8c8a0', cloth:'#2a2438', cloth2:'#1a1624', belt:'#ff5fa2', hat:'#16121e', pants:'#1a1624'},
    hp:4800, mp:75, atk:13, spd:300, crit:8,
    color:'#ff5fa2',
    skillDesc:['图穷匕见', '藏形匿影', '见血封喉', '以血还血', '鱼肠匕现', '白虹贯日']
  },
  {
    id:'beast', name:'驭兽师', title:'万兽灵官', weaponIdx:10, weaponType:'beast',
    desc:'铃唤百兽，魂灵护体，召唤压制型',
    pal:{skin:'#f0d9b8', cloth:'#2a5a50', cloth2:'#163a34', belt:'#ffb04a', hat:'#1e3a30', pants:'#163a34'},
    hp:5200, mp:85, atk:11, spd:245, crit:3,
    color:'#35d0ba',
    skillDesc:['灵犬突咬', '蜂群刺针', '白虎啸', '玄武镇岳', '朱雀焚天', '万兽朝宗']
  },
  {
    id:'frost', name:'玄冰使', title:'冰魄真人', weaponIdx:11, weaponType:'frost',
    desc:'冰封万里，霜冻迟滞，远程控制型',
    pal:{skin:'#f0d9b8', cloth:'#3a5a8a', cloth2:'#243a5e', belt:'#bfe0ff', hat:'#1a2e4a', pants:'#243a5e'},
    hp:4900, mp:110, atk:11, spd:250, crit:4,
    color:'#7fb2ff',
    skillDesc:['冰锥术', '寒冰环', '霜冻新星', '冰封千里', '冰龙卷', '寂灭冰狱']
  },
  {
    id:'archer', name:'神弓手', title:'百步穿杨', weaponIdx:12, weaponType:'archer',
    desc:'贯射钉敌，落日连珠，远程精准',
    pal:{skin:'#e8c8a0', cloth:'#7a2418', cloth2:'#4a1408', belt:'#ffd166', hat:'#3a0e08', pants:'#4a1408'},
    hp:4800, mp:100, atk:12, spd:262, crit:7,
    color:'#ffcf5a',
    skillDesc:['百步穿杨', '一箭双雕', '后羿射日', '辕门射戟', '万箭归宗', '落日神弓']
  },
  {
    id:'monkey', name:'伏魔僧', title:'少林武僧', weaponIdx:13, weaponType:'monkey',
    desc:'禅杖横扫，金刚伏魔，近战灵动爆发型',
    pal:{skin:'#d8b48a', cloth:'#c8721a', cloth2:'#8a3a10', belt:'#8a1a10', hat:'#0a0a0a', pants:'#5a2a10'},
    hp:5200, mp:90, atk:13, spd:285, crit:4,
    color:'#ffcf6a',
    skillDesc:['横扫千军', '金钟罩', '狮子吼', '伏魔禅杖', '少林棍法', '金刚伏魔']
  },
  {
    id:'strategist', name:'卧龙', title:'诸葛武侯', weaponIdx:14, weaponType:'strategist',
    desc:'羽扇纶巾，运筹帷幄，远程阵法控场型',
    pal:{skin:'#f0d9b8', cloth:'#1e3358', cloth2:'#12213b', belt:'#cfe4ff', hat:'#0d1a2e', pants:'#12213b'},
    hp:4700, mp:120, atk:10, spd:255, crit:4,
    color:'#8fd0ff',
    skillDesc:['锦囊妙计', '借东风', '火烧赤壁', '八阵图', '空城计', '星落五丈原']
  },
  {
    id:'painter', name:'丹青客', title:'画圣', weaponIdx:15, weaponType:'painter',
    desc:'丹青临摹，按像扣血，狂草最狠',
    pal:{skin:'#f0d9b8', cloth:'#20242e', cloth2:'#12151c', belt:'#ff5a6e', hat:'#0e1016', pants:'#12151c'},
    hp:4700, mp:115, atk:11, spd:256, crit:5,
    color:'#ff7a8a',
    skillDesc:['楷书临摹', '隶书临摹', '行书临摹', '魏碑临摹', '圆体临摹', '狂草临摹']
  },
  {
    id:'poet', name:'诗剑仙', title:'青莲居士', weaponIdx:16, weaponType:'poet',
    desc:'诗词问答，连对递增，答错断连',
    pal:{skin:'#f0d9b8', cloth:'#e8f4ee', cloth2:'#a8d8c0', belt:'#7fd4b0', hat:'#cfe8da', pants:'#a8d8c0'},
    hp:4900, mp:95, atk:12, spd:278, crit:6,
    color:'#8ff0c8',
    skillDesc:['将进酒·出题', '举杯邀月·出题', '青莲扇舞·出题', '十步杀一人·出题', '墨气纵横·择句', '谪仙下凡·择句']
  },
  {
    id:'serpent', name:'水灵仙', title:'白蛇仙子', weaponIdx:17, weaponType:'serpent',
    desc:'油纸伞下，水漫金山，远程水系控疗型',
    pal:{skin:'#f0d9b8', cloth:'#eaf6ff', cloth2:'#a8d8f0', belt:'#7fe0ff', hat:'#d0ecff', pants:'#a8d8f0'},
    hp:4900, mp:110, atk:10, spd:258, crit:3,
    color:'#8fe8ff',
    skillDesc:['水漫金山', '断桥残雪', '白蛇吐信', '西湖烟雨', '青蛇缠身', '情深断桥']
  },
  /* ★★ v87 新增6职业 */
  {
    id:'bomber', name:'炸弹专家', title:'机关爆破师', weaponIdx:18, weaponType:'bomber',
    desc:'埋雷叠炸，引爆清场，远程爆破',
    pal:{skin:'#d8b48a', cloth:'#6a3410', cloth2:'#3a1e08', belt:'#ff8a3d', hat:'#2e1a0a', pants:'#3a2408'},
    hp:4700, mp:95, atk:12, spd:250, crit:8,
    color:'#ff8a3d',
    skillDesc:['引爆', '燃烧弹', '霰弹', '穿甲弹', '集束弹', '核弹']
  },
  {
    id:'wind', name:'御风客', title:'扶摇游侠', weaponIdx:19, weaponType:'wind',
    desc:'御风推拉，风口吸敌，风势增伤',
    pal:{skin:'#f0d9b8', cloth:'#cfeef5', cloth2:'#8fc4d6', belt:'#a8f0ff', hat:'#dff6ff', pants:'#b8dde8'},
    hp:4400, mp:105, atk:10, spd:290, crit:7,
    color:'#a8f0ff',
    skillDesc:['风刃', '御风诀', '风卷残云', '天罡风阵', '鹏翼九霄', '扶摇·风灭苍穹']
  },
  {
    id:'earth', name:'息壤', title:'厚土道人', weaponIdx:20, weaponType:'earth',
    desc:'地脉岩甲，镇压群敌，近战法术坦克型',
    pal:{skin:'#d8b48a', cloth:'#7a5a2a', cloth2:'#4a3612', belt:'#c9a227', hat:'#3a2a10', pants:'#4a3612'},
    hp:5600, mp:90, atk:11, spd:215, crit:3,
    color:'#c9a227',
    skillDesc:['石笋破土', '厚土岩甲', '崩山裂地', '土遁移形', '万岩囚笼', '后土·镇岳封天']
  },
  {
    id:'jiangshi', name:'将臣', title:'尸王始祖', weaponIdx:21, weaponType:'jiangshi',
    desc:'练习模式首次尸变起身后，技能与普攻吸血30%',
    pal:{skin:'#c8d0c0', cloth:'#4a0e18', cloth2:'#2a0810', belt:'#8b1a2b', hat:'#1a0a10', pants:'#2a1810'},
    hp:5900, mp:60, atk:13, spd:225, crit:5,
    color:'#c8324a',
    skillDesc:['血爪', '尸气缠身', '僵身冲撞', '百尸夜行', '血月尸海', '将臣·不死身']
  },
  {
    id:'ghost', name:'鬼王', title:'森罗之主', weaponIdx:22, weaponType:'ghost',
    desc:'鬼火勾魂，骷髅鬼卒，群鬼噬敌',
    pal:{skin:'#b8c8b0', cloth:'#123a30', cloth2:'#08201a', belt:'#39d9a0', hat:'#0a1814', pants:'#0e2a22'},
    hp:4600, mp:115, atk:10, spd:252, crit:6,
    color:'#39d9a0',
    skillDesc:['鬼火引路', '勾魂索', '万鬼噬', '鬼将协战', '阴兵借道', '森罗殿·鬼王临世']
  },
  {
    id:'demon', name:'妖圣', title:'万妖之尊', weaponIdx:23, weaponType:'demon',
    desc:'七大圣化相，妖气叠层，近战变形爆发型',
    pal:{skin:'#e0b890', cloth:'#5a1240', cloth2:'#32081f', belt:'#ff5fa2', hat:'#2a0a1c', pants:'#3a1028'},
    hp:5200, mp:85, atk:14, spd:255, crit:8,
    color:'#c04aff',
    skillDesc:['妖气爪', '妖相毕露', '牛魔撞山', '九尾妖火', '大鹏镇世', '齐天·妖圣临世']
  },
  /* ★★ v135 新增9职业（可玩基础版：占位模型图，待用户替换正式帧动画图） */
  {
    id:'judge', name:'判官', title:'生死断狱', weaponIdx:24, weaponType:'judge',
    desc:'执掌生死簿，契约锁魂，反制型法术',
    pal:{skin:'#e8d0b0', cloth:'#3a2456', cloth2:'#1f1338', belt:'#9b6dff', hat:'#1f1338', pants:'#1f1338'},
    hp:4700, mp:118, atk:10, spd:250, crit:5,
    color:'#9b6dff',
    skillDesc:['判官笔', '生死契', '勾魂索', '铁面无私', '万鬼听判', '生死·终审判决']
  },
  {
    id:'chess', name:'棋圣', title:'弈道宗师', weaponIdx:25, weaponType:'chess',
    desc:'五身位化为棋盘，落子成阵，运筹控场',
    pal:{skin:'#e8d0b0', cloth:'#2b3a34', cloth2:'#16221d', belt:'#d8c8a0', hat:'#16221d', pants:'#16221d'},
    hp:4750, mp:120, atk:10, spd:250, crit:4,
    color:'#d8c8a0',
    skillDesc:['落子', '开局·布阵', '车·横冲', '马·踏营', '炮·隔山', '一子定乾坤']
  },
  {
    id:'mirror', name:'镜师', title:'照影法师', weaponIdx:26, weaponType:'mirror',
    desc:'以镜反制，借力打力，反制型法师',
    pal:{skin:'#e8d0b0', cloth:'#274a5e', cloth2:'#152e3c', belt:'#7fe8ff', hat:'#152e3c', pants:'#152e3c'},
    hp:4600, mp:115, atk:10, spd:256, crit:5,
    color:'#7fe8ff',
    skillDesc:['镜光刃', '镜界·反照', '碎镜千影', '镜影分身', '万镜归一', '镜花水月']
  },
  {
    id:'forge', name:'锻造师', title:'天工炉主', weaponIdx:27, weaponType:'forge',
    desc:'淬炼神兵，重锤熔火，近战锻造爆发',
    pal:{skin:'#d8b48a', cloth:'#5a2a1a', cloth2:'#38160c', belt:'#ff7a3d', hat:'#38160c', pants:'#38160c'},
    hp:5300, mp:90, atk:13, spd:225, crit:4,
    color:'#ff7a3d',
    skillDesc:['锤击', '淬火·锻锋', '火星四溅', '铁砧震地', '千锤百炼', '天工·神兵问世']
  },
  {
    id:'ball', name:'皮球妖', title:'弹跳妖灵', weaponIdx:28, weaponType:'ball',
    desc:'弹跳撞击，越弹越猛，灵动物理型',
    pal:{skin:'#e8d0b0', cloth:'#5e2444', cloth2:'#3a1429', belt:'#ff6fae', hat:'#3a1429', pants:'#3a1429'},
    hp:4900, mp:95, atk:11, spd:272, crit:6,
    color:'#ff6fae',
    skillDesc:['弹射', '蓄力·弹幕', '连珠弹', '重磅砸落', '漫天球雨', '极限弹跳']
  },
  {
    id:'wealth', name:'铜钱财神', title:'四海财主', weaponIdx:29, weaponType:'wealth',
    desc:'撒钱散财，财运加身，远程法术型',
    pal:{skin:'#e8d0b0', cloth:'#5a4a1a', cloth2:'#382e0c', belt:'#ffd23f', hat:'#382e0c', pants:'#382e0c'},
    hp:5050, mp:100, atk:11, spd:242, crit:5,
    color:'#ffd23f',
    skillDesc:['纸币飞镖', '招财·进宝', '厚钞砸落', '钞卷横扫', '散财满地', '富甲天下']
  },
  {
    id:'devour', name:'吞吞兽', title:'饕餮凶兽', weaponIdx:30, weaponType:'devour',
    desc:'吞噬精灵成长，越吞越强，远程玩法型',
    pal:{skin:'#cbb8a0', cloth:'#3a1e4a', cloth2:'#21102e', belt:'#a34aff', hat:'#21102e', pants:'#21102e'},
    hp:5400, mp:85, atk:12, spd:235, crit:4,
    color:'#a34aff',
    skillDesc:['厚甲·反噬', '吞纳虚空', '蛊惑·丰蓝', '噬魂傀儡', '饕餮回春', '万噬齐发']
  },
  {
    id:'spin', name:'陀螺侠', title:'旋风暴客', weaponIdx:31, weaponType:'spin',
    desc:'旋身化刃，越转越快，近战旋风型',
    pal:{skin:'#d8c0a0', cloth:'#1e4a44', cloth2:'#102c28', belt:'#3fe0c0', hat:'#102c28', pants:'#102c28'},
    hp:4850, mp:98, atk:11, spd:266, crit:6,
    color:'#3fe0c0',
    skillDesc:['陀螺击', '旋力·加速', '旋风斩', '陀螺突进', '风眼', '天旋地转']
  },
  {
    id:'mole', name:'捶地鼠', title:'穿山力士', weaponIdx:32, weaponType:'mole',
    desc:'打地鼠拼手速，分身锤鼠，三连秒小怪',
    pal:{skin:'#d8b48a', cloth:'#4a3a22', cloth2:'#2e2413', belt:'#c89a5a', hat:'#2e2413', pants:'#2e2413'},
    hp:5500, mp:82, atk:13, spd:218, crit:4,
    color:'#c89a5a',
    skillDesc:['锤击·一洞', '钻地·二洞', '土刺·三洞', '穿山·四洞', '震荡·五洞', '地动·六洞']
  },
  {
    id:'dice', name:'骰灵童', title:'天命骰仙', weaponIdx:33, weaponType:'dice',
    desc:'摇骰定命，点数裁决，远程玩法型',
    pal:{skin:'#e8dcd0', cloth:'#3a2a5a', cloth2:'#241838', belt:'#c9a8ff', hat:'#241838', pants:'#241838'},
    hp:4800, mp:90, atk:10, spd:242, crit:5,
    color:'#c9a8ff',
    skillDesc:['摇骰·一', '摇骰·二', '摇骰·三', '摇骰·四', '摇骰·五', '摇骰·六']
  },
  { id:'hoops', name:'篮球终结者', title:'球场裁决者', weaponIdx:34, weaponType:'hoops',
    desc:'运球变球，投篮裁决，控制爆发型',
    pal:{skin:'#f0d8c0', cloth:'#e8542a', cloth2:'#2a3a6a', belt:'#ffd24a', hat:'#2a3a6a', pants:'#2a3a6a'},
    hp:4900, mp:0, atk:10, spd:240, crit:5,
    color:'#ff8a3d',
    skillsUnlocked:[true,false,false,true,false,false],
    skillDesc:['变篮球', '能量饮料', '传球分身', '中场休息', '两分投篮', '三分投篮']
  }
];

/* 属性上限 */
const STAT_CAPS = {
  maxAtk: 99999,
  maxMoveSpeed: 500,
  maxCrit: 50, // 暴击率上限50%
  maxHp: 999999,
  maxMp: 99999
};

/* gameState 已在 01_core.js 提前声明（避免加载期监听器报未定义） */
let G = null, gameMode = '', menuSelection = 0;
/* ★v107 双屏选角：pvpReady[0/1] 分别记录左右玩家是否确认；两边都 true 才开战 */
let pvpState = 'both', pvpSelect = [0,1], pvpReady = [false,false], pvpWinner = -1;
/* ★ 练习模式胜利演出：非平局先进入 pvpVictory，胜者升空放大后再进结算；平局直接结算 */
function enterPvpVictory(w){
  pvpWinner = w;
  gameState = 'pvpVictory';
  if(G) G._victoryT = 0;
}
let pvpFromMenu = true; // true=主菜单双人PK(1级平衡)，false=守门人PK(用当前角色属性)
let savedSingleG = null; // 守门人PK前保存的单人冒险G状态

/* ★ 守门人试炼 / PK 结束后回到单人冒险：把存档的 G 还原回来
   —— 修复：试炼中途退出（暂停→返回城镇 / 战败 / 平局）后 G 残留对战状态，
      导致再进地图时 G.camera 等副本字段缺失而崩溃 */
function restoreSingleGIfNeeded(){
  if(!G) return false;
  if(!G.isPvp && !savedSingleG) return false;
  if(!savedSingleG) return false;
  const trialPlayer = G.player;
  G = savedSingleG;
  savedSingleG = null;
  if(G){
    G.isPvp = false;
    G.player2 = null;
    if(!G.camera) G.camera = { x:0, y:0 };
    if(!G.drops) G.drops = [];
    if(!G.traps) G.traps = [];
    if(G.player){
      G.player.hp = G.player.maxHp;
      G.player.mp = G.player.maxMp;
      G.player.dead = false;
      G.player.state = 'idle';
      G.player.action = null;
      G.player.invuln = 0.6;
    } else if(trialPlayer){
      G.player = trialPlayer;
    }
  }
  return true;
}
let currentSkillCaster = null;
let currentSkillIdx = -1;   // 当前正在释放的技能索引（用于技能等级加成）
let charSelectState = { phase:'single', selections:[0,0], step:0 };
let playerName = ''; // 玩家角色名字
let nameInputActive = false; // 命名输入框激活状态

/* 隐藏输入框：用于支持中文输入法 */
const nameInputBox = document.createElement('input');
nameInputBox.style.cssText = 'position:fixed;opacity:0;pointer-events:none;left:-9999px;top:-9999px;width:10px;height:10px;';
document.body.appendChild(nameInputBox);
nameInputBox.addEventListener('input', ()=>{
  if(gameState === 'nameInput' && nameInputActive){
    playerName = nameInputBox.value.slice(0, 12);
  }
});
nameInputBox.addEventListener('compositionend', ()=>{
  if(gameState === 'nameInput' && nameInputActive){
    playerName = nameInputBox.value.slice(0, 12);
  }
});

function getPlayerPalette(player){
  if(player.charId){
    const char = CHARACTERS.find(c => c.id === player.charId);
    if(char) return char.pal;
  }
  /* 默认调色板 */
  return {skin:'#f0d9b8', cloth:'#1e3a5f', cloth2:'#122438', belt:'#ffd166', hat:'#0d1b2e', pants:'#122438'};
}

function startSingleWithChar(charIdx){
  const char = CHARACTERS[charIdx];
  gameMode = 'single';
  G = { t:0, player: makePlayerWithChar(char), enemies:[], projectiles:[], particles:[], effects:[], texts:[],
    levelIdx:0, waveIdx:0, waveState:'idle', waveTimer:0, waveNum:0,
    combo:0, comboTimer:0, shake:0, hitstop:0, flash:0, hitFlashColor:'#fff', totalKills:0, bannerText:'', bannerTimer:0,
    currentIsBoss:false, camera:{x:0,y:0}, worldWidth:999999, traps:[], selectedChar:charIdx,
    drops: [], clearedLevels: [], skillDamageStats: {} };
  // 先进入命名界面，命名完成后再进城镇
  gameState = 'nameInput';
  nameInputActive = true;
  playerName = '';
  nameInputBox.value = '';
  /* ★ 新手装备与初始资源：保证铁匠铺/增幅系统开局可用 */
  const sp = G.player;
  sp.equipment.weapon = makeStarterEquip('weapon', char.weaponIdx);
  sp.equipment.head = makeStarterEquip('head', char.weaponIdx);
  sp.equipment.armor = makeStarterEquip('armor', char.weaponIdx);
  sp.equipment.shoes = makeStarterEquip('shoes', char.weaponIdx);
  sp.equipment.necklace = makeStarterEquip('necklace', char.weaponIdx);
  sp.equipment.ring = makeStarterEquip('ring', char.weaponIdx);
  sp.equipment.bracer = makeStarterEquip('bracer', char.weaponIdx);
  sp.materials.enhance_stone_low = 12;
  sp.materials.chaos_stone = 3;
  sp.materials.adjust_box = 2;   /* ★ v44：开局送 2 个调整箱，让新手能立刻试品级重掷 */
  sp.gold = 800;
  sp.amplifyStones = { amplify_stone_common: 6 };
  /* ★ 开局送一组新手药水（回血瓶 / 回蓝瓶） */
  if(window.POTION){ POTION.starter(sp); }
  recalcPlayerStats();
  sp.hp = sp.maxHp;
  sp.mp = sp.maxMp;
  setTimeout(()=>nameInputBox.focus(), 100);
  if(window.showTouchControls) window.showTouchControls(false);
  updateSkillIcons(1, G.player.weaponIdx);
}

function startPvpWithChar(char1Idx, char2Idx){
  const char1 = CHARACTERS[char1Idx], char2 = CHARACTERS[char2Idx];
  const w1 = WEAPONS[char1.weaponIdx], w2 = WEAPONS[char2.weaponIdx];
  const bal1 = PVP_BALANCE[w1.id], bal2 = PVP_BALANCE[w2.id];
  G = { t:0, player:null, player2:null, enemies:[], projectiles:[], particles:[], effects:[], texts:[],
    levelIdx:0, waveIdx:0, waveState:'fight', waveTimer:0,
    combo:0, comboTimer:0, shake:0, hitstop:0, flash:0, hitFlashColor:'#fff', totalKills:0, bannerText:'', bannerTimer:0, isPvp:true };
  /* ★★v109 每次开战随机一套环境地图 */
  if(typeof pickPvpEnv === 'function') G.pvpEnv = pickPvpEnv();
  G.player = makePvpPlayerWithChar(1, char1, bal1);
  G.player2 = makePvpPlayerWithChar(2, char2, bal2);
  G.player.x = VW*0.25; G.player.y = laneY(2); G.player.facing = 1;
  G.player2.x = VW*0.75; G.player2.y = laneY(2); G.player2.facing = -1;
  gameState = 'playing';
  G.waveState = 'fight';
  G.bannerText = '对决开始！'; G.bannerTimer = 1.5;
  if(window.showTouchControls) window.showTouchControls(true);
  updateSkillIcons(1, char1.weaponIdx);
  updateSkillIcons(2, char2.weaponIdx);
  startBGM();
}

/* 守门人PK：用当前角色等级装备 vs AI对手 */
function startGatekeeperPvp(){
  if(!G || !G.player) return;
  /* 保存单人冒险状态 */
  savedSingleG = G;
  pvpFromMenu = false;

  const p = G.player;
  const char = CHARACTERS.find(c => c.id === p.charId) || CHARACTERS[p.weaponIdx] || CHARACTERS[0];

  /* 创建AI对手：根据玩家等级匹配 */
  const lv = p.level || 1;
  const growth = getLevelGrowth(lv);
  const aiHp = Math.round((p.maxHp || 200) * 0.95);
  const aiAtk = Math.round((p.atk || 10) * 0.9);
  const aiSpd = (p.moveSpeed || 300);

  G = { t:0, player:null, player2:null, enemies:[], projectiles:[], particles:[], effects:[], texts:[],
    levelIdx:0, waveIdx:0, waveState:'fight', waveTimer:0,
    combo:0, comboTimer:0, shake:0, hitstop:0, flash:0, hitFlashColor:'#fff', totalKills:0, bannerText:'', bannerTimer:0, isPvp:true };

  /* 玩家1 = 当前角色（保留等级装备） */
  G.player = p;
  G.player.x = VW*0.25; G.player.y = laneY(2); G.player.facing = 1;
  G.player.hp = G.player.maxHp; // 满血进入PK
  G.player.dead = false;
  /* ★v202 守门人试炼复用当前角色对象：重置尸变状态，避免上一场的 30% 吸血延续到新一局 */
  G.player.jiangshiRevived = false;
  G.player.jiangshiRage = false;
  G.player.jiangshiReviveStage = 0;
  G.player.jiangshiReviveT = 0;
  G.player.jiangshiLifestealUnlocked = false;
  G.player.state = 'idle';
  G.player.action = null;
  G.player.invuln = 0;
  G.player.hitFlash = 0;

  /* 玩家2 = AI对手 */
  G.player2 = {
    isPlayer:true, playerNum:2, x:VW*0.75, y:laneY(2), h:0, vy:0, kx:0, facing:-1,
    hp:aiHp, maxHp:aiHp, mp:p.maxMp, maxMp:p.maxMp, level:lv, exp:0, expNext:80,
    atk:aiAtk, weaponIdx:p.weaponIdx, charId: char.id,
    state:'idle', walkPhase:0, action:null, attackBuffer:0, comboWindow:0, comboIdx:0,
    invuln:0, hitFlash:0, hurtT:0, dead:false, cds:[0,0,0,0,0,0], moveSpeed:aiSpd,
    launchT:0, jumpT:0, landingT:0, landingStartH:0,
    upperArmAng:1.05, foreArmAng:-1.1, weaponAng:0, bodyLean:0.05, kneeBend:3,
    backUpperArmAng:1.5, backForeArmAng:-1.5, legPose:0,
    dodgeT:0, dodgeCd:0, dodgeDir:0, stamina:100, maxStamina:100,
    skillLevels:[1,1,1,1,1,1], skillsUnlocked:[true,true,true,true,true,true], pvpAllSkills:true,
    isAI:true
  };

  gameState = 'playing';
  G.waveState = 'fight';
  G.bannerText = '守门人试炼！'; G.bannerTimer = 1.5;
  if(window.showTouchControls) window.showTouchControls(true);
  updateSkillIcons(1, p.weaponIdx);
  updateSkillIcons(2, p.weaponIdx);
  startBGM();
}

/* 主页双人PK：玩家选一个职业，AI自动匹配对手（1级平衡） */
function startPvpVsAI(charIdx){
  const char1 = CHARACTERS[charIdx];
  /* AI随机选一个不同的职业 */
  let aiIdx;
  do { aiIdx = Math.floor(Math.random()*CHARACTERS.length); } while(aiIdx === charIdx);
  const char2 = CHARACTERS[aiIdx];

  const w1 = WEAPONS[char1.weaponIdx], w2 = WEAPONS[char2.weaponIdx];
  const bal1 = PVP_BALANCE[w1.id], bal2 = PVP_BALANCE[w2.id];

  savedSingleG = null;
  pvpFromMenu = true;

  G = { t:0, player:null, player2:null, enemies:[], projectiles:[], particles:[], effects:[], texts:[],
    levelIdx:0, waveIdx:0, waveState:'fight', waveTimer:0,
    combo:0, comboTimer:0, shake:0, hitstop:0, flash:0, hitFlashColor:'#fff', totalKills:0, bannerText:'', bannerTimer:0, isPvp:true };

  G.player = makePvpPlayerWithChar(1, char1, bal1);
  G.player2 = makePvpPlayerWithChar(2, char2, bal2);
  G.player2.isAI = true; /* AI自动行动 */

  G.player.x = VW*0.25; G.player.y = laneY(2); G.player.facing = 1;
  G.player2.x = VW*0.75; G.player2.y = laneY(2); G.player2.facing = -1;

  gameState = 'playing';
  G.waveState = 'fight';
  G.bannerText = '对决开始！'; G.bannerTimer = 1.5;
  if(window.showTouchControls) window.showTouchControls(true);
  updateSkillIcons(1, char1.weaponIdx);
  updateSkillIcons(2, char2.weaponIdx);
  startBGM();
}

function newGame(mode){
  gameMode = mode || 'single';
  if(gameMode==='single'){
    G = { t:0, player: makePlayer(), enemies:[], projectiles:[], particles:[], effects:[], texts:[],
      levelIdx:0, waveIdx:0, waveState:'idle', waveTimer:0, waveNum:0,
      combo:0, comboTimer:0, shake:0, hitstop:0, flash:0, hitFlashColor:'#fff', totalKills:0, bannerText:'', bannerTimer:0,
      currentIsBoss:false, camera:{x:0,y:0}, worldWidth:999999, traps:[] };
    gameState = 'playing';
    if(window.showTouchControls) window.showTouchControls(false);
    updateSkillIcons(1, G.player.weaponIdx);
  } else {
    G = { t:0, player:null, player2:null, enemies:[], projectiles:[], particles:[], effects:[], texts:[],
      levelIdx:0, waveIdx:0, waveState:'fight', waveTimer:0,
      combo:0, comboTimer:0, shake:0, hitstop:0, flash:0, hitFlashColor:'#fff', totalKills:0, bannerText:'', bannerTimer:0, isPvp:true };
    gameState = 'pvpSelect';
    pvpState = 'both'; pvpSelect = [0,1]; pvpReady = [false,false]; pvpWinner = -1;
    if(typeof pvpSelScroll !== 'undefined'){ pvpSelScroll = [0,0]; pvpSelDrag = null; }
  }
}
function startPvpFight(){
  /* ★v107 双确认闸门：任意一侧未确认都不开战 */
  if(!pvpReady || !pvpReady[0] || !pvpReady[1]) return;
  /* ★v107 从主菜单直接进入选角时 G 可能为 null：这里统一重建对战状态，避免开战即报错 */
  G = { t:0, player:null, player2:null, enemies:[], projectiles:[], particles:[], effects:[], texts:[],
    levelIdx:0, waveIdx:0, waveState:'fight', waveTimer:0,
    combo:0, comboTimer:0, shake:0, hitstop:0, flash:0, hitFlashColor:'#fff', totalKills:0,
    bannerText:'', bannerTimer:0, isPvp:true };
  /* ★★v109 每次对战随机环境：沿用选角时已选好的环境，避免背景突变；没有则现场随机 */
  if(typeof pickPvpEnv === 'function' && G.pvpEnv==null) G.pvpEnv = pickPvpEnv();
  const w1 = WEAPONS[pvpSelect[0]], w2 = WEAPONS[pvpSelect[1]];
  G.player = makePvpPlayer(1, pvpSelect[0], PVP_BALANCE[w1.id]);
  G.player2 = makePvpPlayer(2, pvpSelect[1], PVP_BALANCE[w2.id]);
  G.player.x = VW*0.25; G.player.y = laneY(2); G.player.facing = 1;
  G.player2.x = VW*0.75; G.player2.y = laneY(2); G.player2.facing = -1;
  gameState = 'playing';
  G.waveState = 'fight';
  G.bannerText = '对决开始！'; G.bannerTimer = 1.5;
  if(window.showTouchControls) window.showTouchControls(true);
  updateSkillIcons(1, pvpSelect[0]);
  updateSkillIcons(2, pvpSelect[1]);
}
/* ★★ v66 PK属性合理化：把 PVP_BALANCE 的定位属性写入玩家对象。
   crit→暴击率、dodge→回避率、int→技能伤害加成、mpRegen→回蓝倍率。 */
function applyPvpAttributes(pl, bal){
  if(!pl || !bal) return pl;
  pl.critBonus = (bal.crit || 0) / 100;
  pl.dodgeRate = (bal.dodge || 0) / 100;
  pl.skillIntBonus = (bal.int || 0) * 0.005;   /* ★v119 0.004→0.005，智力70≈+35%，放大法系特色(PK有预算池封顶不失衡) */
  pl.mpRegenMul = bal.mpRegen || 1;
  pl.pvpDodge = (bal.dodge || 0) / 100;
  return pl;
}

function makePvpPlayer(num, weaponIdx, bal){
  /* ★v120 练习模式统一加血：只改创建出的对战实例，PVP_BALANCE 原表保持不变 */
  const pvpMaxHp = Math.round((bal.hp || 0) + (typeof PVP_EXTRA_HP !== 'undefined' ? PVP_EXTRA_HP : 0));
  const pl = { isPlayer:true, playerNum:num, x:VW*0.35, y:laneY(3), h:0, vy:0, kx:0, facing:num===1?1:-1,
    hp:pvpMaxHp, maxHp:pvpMaxHp, mp:bal.mp, maxMp:bal.mp, level:60, exp:0, expNext:80,
    atk:bal.atk, weaponIdx, state:'idle', walkPhase:0, action:null, attackBuffer:0, comboWindow:0, comboIdx:0,
    invuln:0, hitFlash:0, hurtT:0, dead:false, cds:[0,0,0,0,0,0], moveSpeed:bal.spd, launchT:0, jumpT:0, landingT:0, landingStartH:0,
    upperArmAng:1.05, foreArmAng:-1.1, weaponAng:0, bodyLean:0.05, kneeBend:3,
    backUpperArmAng:1.5, backForeArmAng:-1.5, legPose:0,
    /* ★ 保留职业画像的初始技能解锁表（篮球终结者：开局仅1/4常亮）；PVP 仍标记全开以跳过等级校验 */
    skillLevels:[1,1,1,1,1,1], skillsUnlocked:(function(){ const _w=WEAPONS[weaponIdx]; const _c=_w?CHARACTERS.find(c=>c.id===_w.id):null; return _c&&_c.skillsUnlocked?_c.skillsUnlocked.slice():[true,true,true,true,true,true]; })(), pvpAllSkills:true,
    dodgeT:0, dodgeCd:0, dodgeDir:0, stamina:100, maxStamina:100 };
  /* ★ PK / 练习模式也穿戴飞行道具：默认给「翅膀」，更炫也好区分对手 */
  pl.equipment = {};
  if(window.MOUNT){
    MOUNT.ensure(pl);
    if(pl.equipment && pl.equipment.mount) pl.equipment.mount.model = 'wing';
  }
  applyPvpAttributes(pl, bal);   /* ★v66 定位属性 */
  return pl;
}
function makePlayer(){
  return { isPlayer:true, playerNum:1, x:VW*0.35, y:laneY(3), h:0, vy:0, kx:0, facing:1,
    hp:150, maxHp:150, mp:100, maxMp:100, level:1, exp:0, expNext:80, atk:15, weaponIdx:0,
    state:'idle', walkPhase:0, action:null, attackBuffer:0, comboWindow:0, comboIdx:0,
    invuln:0, hitFlash:0, hurtT:0, dead:false, cds:[0,0,0,0,0,0], moveSpeed:350,
    launchT:0, jumpT:0, landingT:0, landingStartH:0,
    upperArmAng:1.05, foreArmAng:-1.1, weaponAng:0, bodyLean:0.05, kneeBend:3,
    backUpperArmAng:1.5, backForeArmAng:-1.5, legPose:0,
    dodgeT:0, dodgeCd:0, dodgeDir:0, stamina:100, maxStamina:100 };
}
function makePlayerWithChar(char){
  return { isPlayer:true, playerNum:1, x:VW*0.35, y:laneY(3), h:0, vy:0, kx:0, facing:1,
    hp:char.hp, maxHp:char.hp, mp:char.mp, maxMp:char.mp, 
    /* ★ 改进2: 血条延迟效果 */
    displayHp:char.hp, damageHp:char.hp,
    level:1, exp:0, expNext: getExpNeed(1), 
    skillPoints: SP_START,
    skillLevels: [1, 1, 0, 0, 0, 0],
    skillsUnlocked: (char.id==='hoops'||char.id==='devour') ? [true,true,true,true,true,true] : (char.skillsUnlocked || [true, true, false, false, false, false]),
    atk:char.atk, weaponIdx:char.weaponIdx,
    baseStat: { atk:char.atk, maxHp:char.hp, maxMp:char.mp, moveSpeed:char.spd, critBonus:0, def:0 },
    state:'idle', walkPhase:0, action:null, attackBuffer:0, comboWindow:0, comboIdx:0,
    invuln:0, hitFlash:0, hurtT:0, dead:false, cds:[0,0,0,0,0,0], moveSpeed:char.spd,
    launchT:0, jumpT:0, landingT:0, landingStartH:0,
    upperArmAng:1.05, foreArmAng:-1.1, weaponAng:0, bodyLean:0.05, kneeBend:3,
    backUpperArmAng:1.5, backForeArmAng:-1.5, legPose:0,
    charId:char.id,
    dodgeT:0, dodgeCd:0, dodgeDir:0, stamina:100, maxStamina:100,
    /* 装备系统 */
    equipment: { weapon:null, head:null, armor:null, shoes:null, necklace:null, ring:null, bracer:null },
    inventory: [],
    gold: 0,
    materials: { enhance_stone_low:0, enhance_stone_mid:0, enhance_stone_high:0, chaos_stone:0, adjust_box:0 },
    amplifyStones: {},
    propBonuses: { atk:0, hp:0, mp:0, cdReduce:0, crit:0 },
    props: { atk_pill:0, hp_pill:0, mp_pill:0, cd_book:0, crit_gem:0 },
    clearedLevels: []
  };
}

/* 出生装备：保证铁匠铺一开局就能使用（DNF式新手白装） */
function makeStarterEquip(slot, weaponIdx){
  const wIdx = weaponIdx || 0;
  const tier = EQUIP_TIERS[0];
  const equip = {
    slot: slot, name: '', tier: tier.id, tierName: tier.name, tierColor: tier.color,
    grade: '中级', gradeMul: 1.0, level: 1, enhance: 0, amplify: 0,
    weaponType: slot === 'weapon' ? (WEAPONS[wIdx] ? WEAPONS[wIdx].id : 'sword') : null,
    baseAtk: 0, baseHp: 0, baseDef: 0, baseSpd: 0, baseCrit: 0, extraStats: []
  };
  if(slot === 'weapon'){ equip.name = (WEAPONS[wIdx] ? WEAPONS[wIdx].name : '青锋剑') + '·初'; equip.baseAtk = 11; }
  else if(slot === 'head'){ equip.name = '粗布头巾'; equip.baseHp = 33; }
  else if(slot === 'armor'){ equip.name = '粗布衣'; equip.baseHp = 33; equip.baseDef = 6; }
  else if(slot === 'shoes'){ equip.name = '布鞋'; equip.baseSpd = 11; }
  else if(slot === 'accessory' || slot === 'ring'){ equip.name = '木坠'; equip.baseCrit = 3; }
  else if(slot === 'necklace'){ equip.name = '铜链'; equip.baseCrit = 2; equip.baseHp = 10; }
  else if(slot === 'bracer'){ equip.name = '粗麻护腕'; equip.baseCrit = 1; equip.baseHp = 16; }
  rollEquipDnf(equip);
  return equip;
}

/* 升级所需经验曲线 */
function getExpNeed(level){
  // 等级越高，需要经验越多，60级封顶（前期升级快、后期平缓）
  return Math.round(260 * Math.pow(level, 1.6));
}

/* 获取升级后属性成长（优化版：每级成长更明显，60级裸装HP>20000） */
function getLevelGrowth(level){
  return {
    hp: Math.round(80 + 15 * level),
    mp: Math.round(40 + 8 * level),
    atk: Math.round(3 + 2 * level)
  };
}
/* ★ DNF式伤害计算：获取敌人防御力 */
function getEnemyDefense(enemy){
  const eLv = enemy.level || (G.levelIdx || 0) + 1;
  const baseDef = enemy.def.boss ? 80 : 50;
  return Math.round(baseDef * Math.pow(1.05, eLv));
}
/* ★ DNF式伤害公式：最终伤害 = 基础伤害 × 防御减伤 × 等级修正 */
function calcDnfDamage(baseDmg, src, target){
  const atkLv = src.level || 1;
  const defLv = target.level || (G.levelIdx || 0) + 1;
  /* ★ 强化/增幅带来的「无视防御攻击力」直接削减目标防御 */
  const srcPierce = (src && src.pierce) || 0;
  const eDef = Math.max(0, (target.defense || getEnemyDefense(target)) - srcPierce);
  /* 防御减伤率：def / (def + 200 + 100 × 攻击者等级) */
  const defDenom = eDef + 200 + 100 * atkLv;
  const defReduction = Math.max(0.1, 1 - eDef / defDenom);
  /* 等级修正：每差1级+4%伤害（最高+240% at Lv60） */
  const lvCorrection = 1 + 0.04 * Math.max(0, atkLv - 1);
  return Math.round(baseDmg * defReduction * lvCorrection);
}
function makePvpPlayerWithChar(num, char, bal){
  /* ★v120 练习模式统一加血：与 makePvpPlayer 保持同一口径 */
  const pvpMaxHp = Math.round((bal.hp || 0) + (typeof PVP_EXTRA_HP !== 'undefined' ? PVP_EXTRA_HP : 0));
  const pl = { isPlayer:true, playerNum:num, x:VW*0.35, y:laneY(3), h:0, vy:0, kx:0, facing:num===1?1:-1,
    hp:pvpMaxHp, maxHp:pvpMaxHp, mp:bal.mp, maxMp:bal.mp, level:60, exp:0, expNext:80,
    atk:bal.atk, weaponIdx:char.weaponIdx, state:'idle', walkPhase:0, action:null, attackBuffer:0, comboWindow:0, comboIdx:0,
    invuln:0, hitFlash:0, hurtT:0, dead:false, cds:[0,0,0,0,0,0], moveSpeed:bal.spd, launchT:0, jumpT:0, landingT:0, landingStartH:0,
    upperArmAng:1.05, foreArmAng:-1.1, weaponAng:0, bodyLean:0.05, kneeBend:3,
    backUpperArmAng:1.5, backForeArmAng:-1.5, legPose:0,
    charId:char.id,
    skillLevels:[1,1,1,1,1,1], skillsUnlocked:[true,true,true,true,true,true], pvpAllSkills:true,
    dodgeT:0, dodgeCd:0, dodgeDir:0, stamina:100, maxStamina:100 };
  /* ★ PK / 练习模式也穿戴飞行道具：默认给「翅膀」，更炫也好区分对手 */
  pl.equipment = {};
  if(window.MOUNT){
    MOUNT.ensure(pl);
    if(pl.equipment && pl.equipment.mount) pl.equipment.mount.model = 'wing';
  }
  applyPvpAttributes(pl, bal);   /* ★v66 定位属性 */
  return pl;
}

/* ★ 全局特效预算（由 33_main_loop 的自适应画质治理器动态调整） */
if(!window.PFX) window.PFX = { cap:420, scale:0.92, slow:0, shadow:0.85, avg:0.016, acc:0 };
/* ★ v59 粒子再降档：用户反馈「粒子乱堆、杂乱、无意义光子占资源」。
   18 职业满技能时粒子多处叠加，把玩家来源从 0.45 降到 0.32、Boss 0.32→0.24，
   视觉重心交给几何技能体（环/刃/阵）而非碎屑。 */
if(!window.FX_PSCALE) window.FX_PSCALE = { boss:0.24, player:0.32, other:0.45 };
if(!window.__fxSrc) window.__fxSrc = 'player';
/* ★ 粒子对象池：回收的粒子对象复用，避免反复新建对象触发 GC */
if(!window.__partPool) window.__partPool = [];
/* ★ v59 单次喷发硬上限 30→18：一个技能里多次 spawnParticles 叠加不再堆成一片。 */
const FX_BURST_MAX = 18;

/* ★ 顿帧（hitstop）限流器：
   以前每次伤害都直接 Math.max(G.hitstop, 0.03~0.15)，而顿帧期间 dt 只有 10%，
   多段粒子/持续技能每 60~100ms 刷一次顿帧 → 游戏长期以十分之一速度跑，
   表现就是「被多段攻击打中时角色走不动、像卡住」。
   现在：①顿帧有 0.22s 冷却，连续多段不会一直叠；②单次上限 0.08s；③总时长再兜底收敛。 */
function fxHitstop(v){
  if(!G) return;
  const now = performance.now();
  if(G._hsUntil && now < G._hsUntil) return;        /* 冷却中：这一次顿帧忽略 */
  G.hitstop = Math.min(Math.max(G.hitstop, v || 0.05), 0.08);
  G._hsUntil = now + 220;
}

/* ★ 打击反馈分档：轻击 / 重击(浮空) / 暴击 / Boss，
   各自对应震屏幅度、顿帧长度、闪屏时长与闪屏颜色（参照 Dead Cells 打击分层）。 */
/* ★★v210 全面强化打击反馈：震屏幅度与闪屏明显加大，命中「打到肉里」的体感更强。
   顿帧 hs 仅小幅上调并仍受 fxHitstop 的 0.08s 上限 + 220ms 冷却约束，
   避免多段技能把游戏压成慢动作（这是历史上导致「被打中走不动」的根因）。 */
const HIT_FEEDBACK = {
  light:{ shake:9,  hs:0.04, flash:0.10, color:'#fff' },
  heavy:{ shake:16, hs:0.07, flash:0.18, color:'#fff' },
  crit: { shake:22, hs:0.08, flash:0.28, color:'#ffd9a0' },
  boss: { shake:32, hs:0.08, flash:0.34, color:'#ffd700' }
};
function hitFeedbackGrade(target, isCrit, opt){
  if(target && target.def && target.def.boss) return 'boss';
  if(isCrit) return 'crit';
  /* ★ 重击/浮空才走 heavy 档；普通击退 kb 与反馈档位解耦（普攻连击每段都带 kb，
     若认 kb 会把轻刀也抬成重刀反馈）。 */
  if(opt && (opt.heavy || opt.launch)) return 'heavy';
  return 'light';
}
function applyHitFeedback(grade){
  if(!G) return;
  const f = HIT_FEEDBACK[grade] || HIT_FEEDBACK.light;
  G.shake = Math.max(G.shake, f.shake);
  fxHitstop(f.hs);
  G.flash = Math.max(G.flash, f.flash);
  G.hitFlashColor = f.color;
}
/* ★★v210 命中冲击特效：在目标身上叠一圈快速扩散的白色冲击环 + 星芒，
   让「打中了」在视觉上有明确的顿挫点；重击/暴击额外叠一层十字闪光。 */
function hitImpactFx(x, y, grade, color){
  if(!G) return;
  const heavy = (grade === 'heavy' || grade === 'crit' || grade === 'boss');
  addEffect('hitRing', x, y - 30, heavy ? 0.30 : 0.20, {
    color: color || '#ffffff', r: heavy ? 66 : 44
  });
  if(heavy){
    addEffect('impactCross', x, y - 40, 0.22, { color: color || '#fff2c8' });
    spawnParticles(x, y - 40, 10, {
      color: color || '#ffffff', angle: -Math.PI/2, spread: 1.2,
      spMin: 160, spMax: 420, lifeMin: 0.12, lifeMax: 0.32,
      sizeMin: 2, sizeMax: 4, grav: 260
    });
  }
}
function spawnParticles(x,y,n,o){
  /* ★★v109 击杀后不再喷新粒子，击败碎片才是结算期唯一主视觉 */
  if(G && G.isPvp && G.skillSeal && !(o && o.essential)) return;
  const PFX = window.PFX;
  const cur = G.particles.length;
  /* ★ 硬预算：到量就不再生成（旧上限 3000 会让一次连招直接把整台机器压垮） */
  if(cur >= PFX.cap) return;
  o = o||{};
  let cnt = n;
  /* ★ 按来源全局降量（教室大屏弱机为基准）：Boss技能×0.4 / 玩家×0.55 / 其他×0.7 */
  const PS = window.FX_PSCALE || {};
  const psM = PS[window.__fxSrc || 'other'];
  if(psM !== undefined && psM < 1) cnt = Math.max(1, Math.round(cnt * psM));
  if(PFX.scale < 1) cnt = Math.max(1, Math.round(cnt * PFX.scale));      /* 掉帧时按比例少喷 */
  if(cnt > FX_BURST_MAX) cnt = FX_BURST_MAX;                            /* ★ v46 单次喷发硬上限 */
  if(cur > PFX.cap * 0.7) cnt = Math.max(1, Math.round(cnt * 0.5));    /* 接近上限再砍一半 */
  for(let i=0;i<cnt;i++){
    const a = o.angle!==undefined ? o.angle + rand(-(o.spread||0.9),(o.spread||0.9)) : rand(0,TAU);
    const sp = rand(o.spMin||80, o.spMax||450);
    const life = rand(o.lifeMin||0.2, o.lifeMax||0.6);
    /* ★ 粒子对象池：到期回收的对象复用，避免每次喷发新建对象造成 GC 压力 */
    const pt = (window.__partPool && window.__partPool.length) ? window.__partPool.pop() : {};
    pt.x = x; pt.y = y; pt.h = o.h||0;
    pt.vx = Math.cos(a)*sp; pt.vy = Math.sin(a)*sp;
    pt.vh = o.vh!==undefined?o.vh:rand(-100,300);
    pt.life = life; pt.maxLife = life;
    pt.size = rand(o.sizeMin||2,o.sizeMax||6);
    pt.color = o.color||'#fff';
    pt.grav = o.grav!==undefined?o.grav:800;
    pt.isBlood = o.isBlood||false;
    pt.shape = o.shape||null;
    pt.spin = o.spin||0;
    pt.rot = o.rot!==undefined?o.rot:rand(0,TAU);
    G.particles.push(pt);
  }
}
/* 纯视觉武器齐射：让武器模型真的飞出去（像万剑齐发那样），不参与命中判定。
   伤害仍由技能自己结算，这里只负责"看得见武器在飞"，用来替代漫天光点。 */
function fxWeaponVolley(owner, x, y, tx, ty, kind, count, opt){
  opt = opt || {};
  if(!G || !G.projectiles) return;
  const n = Math.max(1, Math.min(count || 6, 24));
  const speed = opt.speed || 1100;
  const spread = opt.spread !== undefined ? opt.spread : 0.42;
  const baseA = Math.atan2(ty - y, tx - x);
  const dist = Math.max(60, Math.hypot(tx - x, ty - y));
  /* ★ 甩出去的武器不再是「纯视觉」：只要 opt.dmg > 0，模型碰到敌人就真的掉血 */
  const dmgV = opt.dmg || 0;
  for(let i=0;i<n;i++){
    const a = baseA + rand(-spread, spread);
    G.projectiles.push({
      kind, x: x + rand(-8,8), y: y + rand(-8,8), h: opt.h !== undefined ? opt.h : 58,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.35,
      life: Math.min(1.8, dist / speed + 0.18),
      w: opt.w || 70, hh: opt.hh || 50, dmg: dmgV, pierce: 1, hitSet: new Set(),
      color: opt.color || '#bcd0d8', facing: Math.cos(a) >= 0 ? 1 : -1,
      rot: a, owner: owner, scale: opt.scale || 1.4, noHit: !(dmgV > 0)
    });
  }
}

/* ★ 特效数量上限：装饰类特效（纯光斑/弧光/裂痕）在超预算时直接丢弃，
   关键特效（巨兵/剑阵/爆炸）则挤掉最老的一个。
   以前没有上限，连放两个技能能堆出上百个带 shadowBlur 的大特效 → 每帧几十次高斯模糊，必卡。 */
const FX_DECOR = { hitRing:1, slashArc:1, emberBurst:1, shockWave:1, groundCrack:1, skyCrack:1, skyGlow:1, afterImage:1, talisman:1, groundFire:1 };
function addEffect(type,x,y,dur,extra){
  /* ★★v109 练习模式击杀保护：一方倒下后停止所有技能特效继续堆叠，
     只保留击败碎片/命中环/残影，避免延迟回调把几十个大特效叠成满屏白光。 */
  if(G && G.isPvp && G.skillSeal){
    const keep = (type==='deathShatter' || type==='hitRing' || type==='afterImage' || type==='bloodStain');
    if(!keep) return;
  }
  /* ★v91：所有图片技能(fxSprite)出现时间统一 +0.5 秒，其它特效与其它参数不变。
     统一在入口拦截，覆盖全部职业(含玄冰使手动注入)与今后新增图片技能。 */
  if(type === 'fxSprite') dur += 0.5;
  const PFX = window.PFX || (window.PFX = { cap:560, scale:1, slow:0, shadow:1 });
  const maxFx = (PFX.fxMax !== undefined) ? PFX.fxMax : (PFX.slow ? 36 : 78);
  /* ★ v56：所有「角色分身/残影/法相」自动绑定当前施法职业的精灵。
     原来只有 charClone/afterImage 的旧 8 职索引，新职业一律回落到 sword，
     于是琴师、诗剑仙放技能会冒出剑客分身。 */
  if(type === 'afterImage' || type === 'charClone' || type === 'asuraAvatar'){
    const src = (typeof currentSkillCaster !== 'undefined' && currentSkillCaster)
      ? currentSkillCaster
      : ((extra && extra.owner && extra.owner.isPlayer) ? extra.owner
        : ((G && G.lastSkillCaster) || (G && G.player)));
    const w = src && WEAPONS && WEAPONS[src.weaponIdx];
    if(w){
      extra = Object.assign({}, extra || {});
      if(extra.spriteKey === undefined) extra.spriteKey = w.id;
      if(extra.weaponIdx === undefined) extra.weaponIdx = src.weaponIdx;
    }
  }
  if(G.effects.length >= maxFx){
    if(FX_DECOR[type]) return;              /* 装饰类：直接不生成 */
    G.effects.shift();                      /* 关键类：挤掉最老的特效 */
  }
  /* ★v76 引子批次标记：技能释放窗口内产生的"引子型"程序特效打上批次号，
     供 fxSprite 在敌处显化那一刻精准清掉本招重复引子(天空裂痕/光柱/引子剑等)。
     命中/爆炸/伤害反馈类不在白名单，全部保留。非技能窗口(普攻/敌人)不标记。 */
  /* ★v76 引子压制：图片 fxSprite 一旦进入显化阶段(LEAD_PURGE_SEQ >= 本批次)，
     同批次的引子型程序特效(天空裂痕/光柱/引子剑)直接不生成——它们多由 setTimeout 延迟产生，
     显化时还没生成，事后清不到，只能在生成入口拦截。命中/爆炸反馈类不在白名单，照常生成。 */
  if(FX_LEAD_TYPES[type] && window.LEAD_PURGE_SEQ === window.CURRENT_CAST_SEQ && window.CURRENT_CAST_SEQ > 0){
    return;
  }
  const _fx = Object.assign({type,x,y,t:0,dur}, extra||{});
  /* ★所有 fxSprite(统一注入 + 19_skills 手写)都自动归属当前技能批次，
     这样玄冰使/水灵仙等手写图片的招式也能压制自己的重复引子 */
  if(type === 'fxSprite' && window.CURRENT_CAST_SEQ > 0 && !_fx._leadSeq){
    _fx._leadSeq = window.CURRENT_CAST_SEQ;
  }
  if(window.CURRENT_CAST_SEQ > 0 && FX_LEAD_TYPES[type]){
    _fx._leadSeq = window.CURRENT_CAST_SEQ;
    /* ★绑定施法者：PK 双人同时放技能时，fxSprite 只清自己的引子，不误伤对手 */
    if(typeof currentSkillCaster !== 'undefined' && currentSkillCaster) _fx._leadOwner = currentSkillCaster;
  }
  G.effects.push(_fx);
}
/* 引子型特效白名单：起手/天空/汇聚/引子飞行类——与图片主视觉意象重复，可清。
   不含 explosion/hitRing/groundCrack/slashArc/iceNova 等命中反馈。 */
const FX_LEAD_TYPES = {
  skyCrack:1, skyPillar:1, flyingSword:1, goldenPillar:1, meteorFall:1,
  qiCharge:1, bladeOrbit:1, axeOrbit:1, pillOrbit:1, waterOrb:1, fireBall:1,
  iceShard:1, comet:1, beam:1
};
function spawnText(x,y,h,text,color,size){
  /* ★ 飘字上限：每帧 strokeText+fillText 很贵，堆太多会拖慢（尤其连招数字） */
  if(G.texts.length > 36) G.texts.shift();
  G.texts.push({x:x+rand(-20,20),y,h,text,color:color||'#fff',size:size||22,t:0,dur:0.8,vx:rand(-40,40),vy:-80});
}
function playerAtk(){ const p = currentSkillCaster || G.player; return p.atk * WEAPONS[p.weaponIdx].atkMul * (typeof wealthBuffMul==='function' ? wealthBuffMul(p) : 1); }
function getAtk(src){ const p = src || currentSkillCaster || G.player; const w = WEAPONS[p.weaponIdx]; return p.atk * (w ? w.atkMul : 1.0) * (typeof wealthBuffMul==='function' ? wealthBuffMul(p) : 1); }

/* ★★ v80 普攻竖向判定：改为 5 身位「轨道制」——玩家与怪物都吸附到固定轨道，
   普攻只命中同一条轨道的目标。视觉站位 == 命中判定，彻底消除「看到打到却没伤害」。
   （保留旧常量名，供尚未改造的调用点引用；值缩小为单轨道容差，避免跨轨道误命中。） */
const BODY_SLOT_PX = 40;
const BASIC_ATTACK_V_SLOTS = 1;
const BASIC_ATTACK_V_TOL = BODY_SLOT_PX * BASIC_ATTACK_V_SLOTS;
/* 普攻命中瞬间给一个白圈，让「打到了」一眼可见 */
function markBasicHit(e){
  if(!e) return;
  addEffect('hitRing', e.x, e.y, 0.22, { color:'#ffffff', r:46 });
  /* ★ 吞吞兽玩法：普攻命中敌人掉一颗黑洞精灵，0.85秒内部冷却防止连击狂掉 */
  if(typeof devourHasFighter === 'function' && devourHasFighter()){
    const now = G.t || 0;
    if(!G._basicOrbCd || now >= G._basicOrbCd){
      G._basicOrbCd = now + 0.85;
      spawnDevourOrb(e.x, e.y, entLane(e), 'basic');
    }
  }
}

function meleeHitRect(src,cx,cy,w,h,dmg,opt){
  opt = opt||{};
  const basic = !!opt.basic;
  /* ★★ v80 轨道制：普攻先按轨道硬过滤——不同身位的敌人绝不会被「视觉误伤」 */
  const srcLane = basic ? entLane(src) : -1;
  if(src.isPlayer){
    for(const e of G.enemies){
      if(!e.alive) continue;
      if(basic){
        /* ★ v81：普攻纵向只看 lane，不看视觉 y（平滑过渡中也照样命中） */
        if(entLane(e) !== srcLane) continue;
        if(Math.abs(e.x-cx) < w/2+e.radius){ damageEnemy(e,dmg,src,opt); markBasicHit(e); }
      } else {
        const vTol = h/2 + e.radius*0.6;
        if(Math.abs(e.x-cx) < w/2+e.radius && Math.abs((e.y-cy)*2.2) < vTol) damageEnemy(e,dmg,src,opt);
      }
    }
    if(G.isPvp){
      const t = src===G.player?G.player2:G.player;
      if(!t || t.dead || t.invuln>0) return;
      if(basic){
        if(entLane(t) !== srcLane) return;
        if(Math.abs(t.x-cx)<w/2+30){ damagePvpPlayer(t,dmg,src,opt); markBasicHit(t); }
      } else {
        if(Math.abs(t.x-cx)<w/2+30 && Math.abs((t.y-cy)*2.2)<h/2+25) damagePvpPlayer(t,dmg,src,opt);
      }
    }
  } else {
    const t = G.player;
    if(t && !t.dead && t.invuln<=0 && Math.abs(t.x-cx)<w/2+30 && Math.abs((t.y-cy)*2.2)<h/2+25){
      damagePlayer(dmg);
      if(opt.launch){ t.launchT = 0.4; t.vy = -400; t.h = Math.max(t.h,1); }
    }
  }
}
function meleeAoe(src,cx,cy,R,dmg,opt){
  opt = opt||{};
  if(src.isPlayer){
    for(const e of G.enemies){ if(!e.alive) continue; const dx=e.x-cx, dy=(e.y-cy)*2.2; if(dx*dx+dy*dy < (R+e.radius)*(R+e.radius)) damageEnemy(e,dmg,src,opt); }
    if(G.isPvp){
      const t = src===G.player?G.player2:G.player;
      /* ★v191：opt.noInvuln（折扇答题真实伤害）可穿过受击无敌帧，避免快速连答时被 0.3s 无敌吞掉 */
      if(t && !t.dead && (t.invuln<=0 || opt.noInvuln)){ const dx=t.x-cx, dy=(t.y-cy)*2.2; if(dx*dx+dy*dy < (R+30)*(R+30)) damagePvpPlayer(t,dmg,src,opt); }
    }
  } else {
    const t = G.player;
    /* ★ 吞吞兽4技能：被噬魂傀儡操控的敌人，被迫释放的招式伤害 -20% */
    const _puppet = src.puppetUntil && (G.t||0) < src.puppetUntil;
    const _pDmg = _puppet ? dmg * 0.8 : dmg;
    if(t && !t.dead && t.invuln<=0){ const dx=t.x-cx, dy=(t.y-cy)*2.2; if(dx*dx+dy*dy < (R+30)*(R+30)){
      damagePlayer(_pDmg);
      if(opt.launch){ t.launchT=0.4; t.vy=-400; t.h=Math.max(t.h,1);}
    } }
  }
}
/* ★v77/v127 PK伤害增强：放大实际伤害后，再由 PVP_SKILL_FRAC 预算截断。
   v127 基础六招54.5%，2技能后下一招追加该招基础额度的50%；2+6最高65%，至少剩35%。 */
const PVP_DAMAGE_BOOST = 3.2;
/* ★v202 练习模式·将臣尸变吸血：只有第一次血条清零、起身恢复 20% 最大生命之后，
   将臣的技能与普攻才按【本次实际伤害】的 30% 回血；吸魂一击自身不重复吸血。 */
const JIANGSHI_PVP_LIFESTEAL = 0.30;
/* ★v206 练习模式天生克制：符咒师【技能】对将臣 +30%（不变）、对鬼王/妖圣 +20%，普攻不参与。 */
const TALISMAN_PVP_COUNTER_JIANGSHI = 1.30;   /* ★v206 将臣维持 +30% */
const TALISMAN_PVP_COUNTER_OTHER    = 1.20;   /* ★v206 鬼王、妖圣为 +20% */
function pvpTalismanCounterMul(src, target, opt){
  if(!(G && G.isPvp) || !src || !target || !src.isPlayer) return 1;
  if(opt && (opt.basic || opt.noBoost && opt.bombBlast)) return 1;
  const sw = (typeof WEAPONS !== 'undefined' && WEAPONS[src.weaponIdx]) || null;
  if(src.charId !== 'talismanist' && (!sw || sw.id !== 'talisman')) return 1;
  const tw = (typeof WEAPONS !== 'undefined' && WEAPONS[target.weaponIdx]) || null;
  const tid = target.charId || (tw && tw.id);
  if(tid !== 'jiangshi' && tid !== 'ghost' && tid !== 'demon') return 1;
  const mul = (tid === 'jiangshi') ? TALISMAN_PVP_COUNTER_JIANGSHI : TALISMAN_PVP_COUNTER_OTHER;
  if(typeof spawnText === 'function') spawnText(target.x, target.y - 70, 100, '天生克制 +' + Math.round((mul - 1) * 100) + '%', '#ffe066', 15);
  return mul;
}
function jiangshiPvpLifesteal(src, final, opt){
  if(!(G && G.isPvp) || !src || src.dead || !src.isPlayer || src.hp === undefined || src.maxHp === undefined) return 0;
  if(opt && opt.noLifesteal) return 0;
  const w = (typeof WEAPONS !== 'undefined' && WEAPONS[src.weaponIdx]) || null;
  if(src.charId !== 'jiangshi' && (!w || w.id !== 'jiangshi')) return 0;
  if(!src.jiangshiLifestealUnlocked || src.jiangshiReviveStage > 0) return 0;
  const heal = Math.round(final * JIANGSHI_PVP_LIFESTEAL);
  if(heal <= 0) return 0;
  const before = src.hp;
  src.hp = Math.min(src.maxHp, src.hp + heal);
  const real = Math.round(src.hp - before);
  if(real > 0 && typeof spawnText === 'function') spawnText(src.x, src.y - 100, 110, '吸血 +' + real, '#ff6a8a', 15);
  return real;
}
function damagePvpPlayer(target,dmg,src,opt){
  opt = opt||{};
  if(!target || target.dead || (target.invuln>0 && !opt.noInvuln)) return;
  /* ★★ 吞吞兽硬兜底：仅6技能(带 devourBurst 标记)可造成伤害；1~5辅助招与普攻一律归零 */
  if(src && typeof devourFighterId === 'function' && devourFighterId(src) === 'devour' && !opt.devourBurst){ dmg = 0; }
  /* ★ v138 折影替身：残影迷惑，35% 概率打空（骰子真实伤害必中，豁免） */
  if(!(opt.diceBurst||opt.hoopsBurst) && !opt.trueHit && target.decoyUntil && (G.t||0) < target.decoyUntil && Math.random() < 0.35){
    spawnText(target.x, target.y - 90, 120, '折影·落空', '#7fe8ff', 16); return;
  }
  /* ★v213 篮球终结者·球形态保护：敌人被变成篮球期间不吃任何非投篮伤害，
     只有 5/6 投篮（hoopsBurst）与 1技能失败的 10% 能结算，其余招式一律 0 伤害 */
  if(target && target.ballUntil && (G.t||0) < target.ballUntil && !opt.hoopsBurst){
    if(!target._ballImmT || (G.t||0) > target._ballImmT){
      target._ballImmT = (G.t||0) + 0.6;
      spawnText(target.x, target.y - 70, 130, '球形态·免伤', '#ffd24a', 16);
    }
    return;
  }
  /* ★ 吞吞兽1技能反噬护甲：护盾期内受技能伤害 -20%（普攻不减免） */
  if(target.devourShieldUntil && (G.t||0) < target.devourShieldUntil && !opt.basic && !opt.hoopsBurst) dmg *= 0.8;
  /* ★ 篮球终结者1技能施法期间：10%伤害减免（霸体站桩，非无敌） */
  if(target.castReduceUntil && (G.t||0) < target.castReduceUntil && !opt.hoopsBurst) dmg *= 0.9;
  /* ★v194 狼毫笔临摹「凝神」：书写期间受到伤害 -60% */
  if(target.painterFocusUntil && (G.t||0) < target.painterFocusUntil && !opt.hoopsBurst) dmg *= 0.4;
  /* ★★ 吞吞兽增伤叠层已取消：devourCount 仅作6技能计数，不再乘入任何伤害 */
  /* ★★v104 影刃「影袭背刺」/丹青客「画龙点睛」致盲：攻击者2秒内50%概率打空（引爆不受影响） */
  if(!opt.bombBlast && !opt.trueHit && src && src.cbState && src.cbState.kind === 'blind' && (G.t||0) < src.cbState.until && Math.random() < 0.5){
    spawnText(target.x, target.y-50, 130, '致盲·落空', src.cbState.color||'#ff5fa2', 16); return;
  }
  /* ★★ v82 降攻状态：攻击方若被挂 weaken（缠绕/封穴/虎威等），伤害按比例下降 */
  if(src && src.statusMark && src.statusMark.kind === 'weaken'
     && (G.t||0) >= (src.statusMark.armAt||0) && (G.t||0) < src.statusMark.until){
    dmg *= (src.statusMark.atkMul || 1);
  }
  /* ★★ v92 炸弹引爆：伤害已由叠层倍率公式算好，不吃 3.2 倍技能放大，
     也不吃 8 秒技能预算池 — 这是炸弹专家唯一的秒杀通道。 */
  /* ★v168 积累型职业(彤弓/风鸣羽扇/森罗鬼杖)：伤害已由贴记/风势/附身层数算足，不吃3.2倍放大、不吃百分比预算池 */
  if(!opt.noBoost && !opt.bombBlast && !opt.devourBurst && !opt.accBurst && !(opt.diceBurst||opt.hoopsBurst)) dmg = Math.round(dmg * PVP_DAMAGE_BOOST);
  /* ★ 藏形匿影：隐身中的角色无法被攻击到（已安装的炸弹必中；骰子真实伤害必中，豁免） */
  if(!(opt.diceBurst||opt.hoopsBurst) && !opt.trueHit && target.stealthT > 0 && !opt.bombBlast){ spawnText(target.x, target.y, 130, '匿影闪避', '#ff5fa2', 18); return; }
  /* ★ 影刃破隐：这一击必定暴击（★v171 支持 opt.forceCrit：彤弓追魂十箭必暴） */
  const forcedP = !!(src && src.forceCrit) || !!opt.forceCrit;
  if(forcedP && src && src.forceCrit) src.forceCrit = false;
  let budgeted = false;
  /* ★v66 回避率：被攻击方按 dodgeRate 概率闪避（隐身/被连携控住时不可闪） */
  if(!forcedP && !opt.bombBlast && !(opt.diceBurst||opt.hoopsBurst) && !opt.trueHit && target.pvpDodge && !(target.rootT>0) && Math.random() < target.pvpDodge){
    spawnText(target.x, target.y - 60, 130, '闪避', '#9fe8ff', 18);
    addEffect('afterImage', target.x, target.y, 0.22, {color:'#9fe8ff', facing:target.facing||1});
    return;
  }
  /* ★★v104 诗剑仙「醉剑十步」自身增益：3秒内暴击率+n%；伏魔僧「金钟反震」由下方反弹处理 */
  const _comboCrit = (src && src.cbSelf && src.cbSelf.kind === 'fan') ? (src.cbSelf.val||0) : 0;
  const critChance = 0.10 + (src && src.critBonus ? src.critBonus : 0) + _comboCrit;
  /* ★v92 炸弹引爆走固定叠层伤害，不吃暴击随机，数字稳定可预期
     ★v212 投篮裁决(hoopsBurst)同理：命中就按 1/2 或 2/3 结算，不允许随机暴击把比例打乱 */
  const isCrit = !opt.noCrit && !opt.noBoost && !opt.bombBlast && !opt.hoopsBurst && (forcedP || (!budgeted && Math.random() < critChance));
  /* ★ v57：影刃破隐后的强化暴击窗口 */
  const critMul = (src && src.shadowCritUntil > (G.t||0)) ? 2.4 : 1.5;
  /* ★★ v64 状态连携增伤（PK 同步）：目标处于连携状态时后续技能额外增伤 */
  let linkedName = '';
  /* ★v93 炸弹引爆伤害完全由叠层公式决定，不再吃连携加成，保证 5普攻/全技能/补弹三档阈值精确
     ★v212 投篮裁决同理：百分比裁决不吃连携加成 */
  if(!opt.bombBlast && !opt.hoopsBurst && src && src.isPlayer && target.statusMark && (G.t||0) >= (target.statusMark.armAt||0) && (G.t||0) < target.statusMark.until){
    dmg *= (1 + (target.statusMark.bonus || 0));
    linkedName = target.statusMark.name || '连携';
  }
  let final = isCrit ? Math.round(dmg*critMul) : Math.round(dmg);
  /* ★★ v66/v127 PK平衡：预算必须封在【最终伤害】上（含暴击/连携），
     且只约束【技能伤害】——普攻(opt.basic)不吃预算，否则放完技能后普攻被池截断打不出伤害。
     v127：六招额度在8秒窗口内累加，基础总额54.5%，2技能后下一招追加该招基础额度的50%，最高总额65%。 */
  /* ★v168 accBurst 积累型伤害豁免预算池：练习模式不设血量百分比上限（诗人不用此标记，仍受上限约束） */
  if(!opt.accBurst && !opt.basic && !opt.bombBlast && !opt.devourBurst && !(opt.diceBurst||opt.hoopsBurst) && src && src.pvpBudget && (G.t || 0) < (src.pvpBudget.until || 0)){
    if(src.pvpBudget.left <= 0) return;
    /* ★★ v82：单次命中最多扣「一份常规招式额度」，防止多段技能一次吃光整个累加池
       （-spear 曾出现单段2586把池子清空、后续招式无伤害）。大招爆发额另外允许。 */
    const tgtMax = (target && target.maxHp) ? target.maxHp : 3000;
    const inBurst = (G.t||0) < (src.pvpBudget.burstUntil || 0);
    const perHitCap = inBurst ? Infinity
      : tgtMax * ((typeof PVP_SKILL_FRAC !== 'undefined' ? Math.max.apply(null, PVP_SKILL_FRAC) : 0.2) + 0.05);
    const cut = Math.min(final, src.pvpBudget.left, perHitCap);
    src.pvpBudget.left -= cut;
    final = cut;
    budgeted = true;
  }
  if(final <= 0) return;
  /* ★v206 符咒师技能对将臣 +30%、鬼王/妖圣 +20%（放在预算截断之后，确保实际伤害真的增加）
     ★v212 投篮百分比裁决不吃职业克制，保证 1/2、2/3 精确落地 */
  if(!opt.hoopsBurst) final = Math.round(final * pvpTalismanCounterMul(src, target, opt));
  /* ★v93 最终保险：引爆最多溢出 25% 血量，防止任何后续加成把秒杀演出变成离谱数字 */
  if((opt.bombBlast || opt.devourBurst || (opt.diceBurst||opt.hoopsBurst)) && target.hp && final > target.hp*1.25) final = Math.round(target.hp*1.25);
  /* ★v202 将臣起身后的技能/普攻吸血（按最终结算伤害 final 的 30%） */
  if(typeof jiangshiPvpLifesteal === 'function') jiangshiPvpLifesteal(src, final, opt);
  if(linkedName) spawnText(target.x, target.y - 40, 150 + target.h, '连携·' + linkedName, target.statusMark.color || '#ffd166', 18);
  target.hp -= final; target.hitFlash = 0.12; target.hurtT = 0.15; if(!opt.noInvuln) target.invuln = 0.3;
  spawnText(target.x, target.y, 100+target.h, (isCrit?'暴击 ':'')+final, isCrit?'#ff6a4a':'#ffe9a8', isCrit?28:22);
  /* ★★v119 元素被动：技能命中施加减速/灼烧/腐蚀，放大元素职业特色（普攻/引爆/吞噬爆发不触发） */
  if(typeof applyElemPassive === 'function' && !opt.devourBurst) applyElemPassive(target, src, opt, final);
  /* ★★v104 伏魔僧「金钟反震」/ v140 镜师「镜界反照」：3秒内受击反弹n%给攻击者（不吃暴击/不再触发反震，避免递归） */
  if(target.cbSelf && (target.cbSelf.kind === 'bell' || target.cbSelf.kind === 'mirror') && src && src !== target && !src.dead && !opt.bombBlast){
    const reflect = Math.max(1, Math.round(final * (target.cbSelf.val||0.3)));
    const isMirror = target.cbSelf.kind === 'mirror';
    src.hp -= reflect; src.hitFlash = 0.1;
    spawnText(src.x, src.y-40, 130, (isMirror ? '镜界反照 ' : '金钟反震 ') + reflect, isMirror ? '#7fe8ff' : '#ffcf5a', 18);
    addEffect('hitRing', src.x, src.y, 0.25, {color:isMirror ? '#7fe8ff' : '#ffcf5a', r:50});
  }
  playSound(isCrit ? 'crit' : 'impact');   /* ★v210 暴击专属音 */
  if(opt.kb){
    const kbForce = Math.min(opt.kb*0.3, 80);
    target.kx = (Math.sign(target.x-src.x)||1)*kbForce;
  }
  if(opt.launch){ target.launchT=0.4; target.vy=-400; target.h=Math.max(target.h,1); }
  const _pvpGrade = hitFeedbackGrade(target, isCrit, opt);
  spawnParticles(target.x, target.y-target.h-50, isCrit?26:16, {color:isCrit?'#ff1111':'#aa0000', spMin:120, spMax:isCrit?460:300, lifeMin:0.3, lifeMax:0.7, sizeMin:2, sizeMax:6, grav:1500, vh:rand(50,200), isBlood:true});
  /* ★v210 命中冲击星芒，强化 PVP 打击顿挫 */
  hitImpactFx(target.x, target.y-target.h, _pvpGrade, isCrit?'#ffd9a0':'#ffffff');
  applyHitFeedback(_pvpGrade);
  /* ★★v109 击杀封印：致命一击后立即压闪，避免妖圣等高闪技能把屏幕叠白 */
  if(G.isPvp && G.skillSeal && G.flash > 0.10){ G.flash = 0.10; G.hitFlashColor = '#d8e2ea'; }
}
function damageEnemy(e,dmg,src,opt){
  opt = opt||{};
  if(!e.alive) return;
  /* ★v213 篮球终结者·球形态保护：被变成篮球的敌人只吃 5/6 投篮（hoopsBurst）与 1技能失败的 10%，
     普攻/其它技能全部 0 伤害，保证"变成篮球就不会掉血" */
  if(e.ballUntil && (G.t||0) < e.ballUntil && !opt.hoopsBurst){
    if(!e._ballImmT || (G.t||0) > e._ballImmT){
      e._ballImmT = (G.t||0) + 0.6;
      spawnText(e.x, e.y - 70, 120, '球形态·免伤', '#ffd24a', 16);
    }
    return;
  }
  /* ★★ 吞吞兽硬兜底：仅6技能(带 devourBurst 标记)可造成伤害；1~5辅助招与普攻一律归零，
     即使有遗漏的追踪弹/被动通道也不会再对敌人掉血。 */
  if(src && typeof devourFighterId === 'function' && devourFighterId(src) === 'devour' && !opt.devourBurst){ dmg = 0; }
  /* ★ v138 折影替身：目标身侧残影迷惑，35% 概率打空 */
  if(!opt.trueHit && e.decoyUntil && (G.t||0) < e.decoyUntil && Math.random() < 0.35){
    spawnText(e.x, e.y - 90, 120, '折影·落空', '#7fe8ff', 16); return;
  }
  /* ★★ 吞吞兽增伤叠层已取消：devourCount 仅作6技能计数，不再乘入任何伤害 */
  /* ★ Boss伤害统计：追踪每个技能对Boss的伤害 */
  if(e.def && e.def.boss && src && src.isPlayer && G && G.skillDamageStats){
    const skillIdx = (typeof currentSkillIdx !== 'undefined') ? currentSkillIdx : -1;
    const key = skillIdx >= 0 ? 'skill' + skillIdx : 'attack';
    if(!G.skillDamageStats[key]) G.skillDamageStats[key] = { total: 0, count: 0 };
    G.skillDamageStats[key].total += dmg;
    G.skillDamageStats[key].count += 1;
  }
  /* ★ 敌人格挡机制 */
  let blocked = false;
  if(e.blocking && e.blocking > 0 && !opt.ignoreBlock && !opt.hoopsBurst){   /* ★v190 opt.ignoreBlock：折扇答题伤害不吃格挡减伤；★v212 投篮裁决同样不吃格挡 */
    blocked = true;
    dmg *= 0.2; /* 格挡减少80%伤害 */
    spawnText(e.x, e.y, 120+e.h, '格挡!', '#88ccff', 24);
    playSound('impact');
    addEffect('hitRing', e.x, e.y, 0.3, {color:'#88ccff', r:50});
  }
  /* ★ DNF式伤害计算：玩家攻击敌人时应用防御减伤+等级修正。
     opt.ignoreDef（六道轮回拳·万法破除）可无视防御，直接造成满额伤害 */
  if(src && src.isPlayer && !blocked && !opt.ignoreDef){
    dmg = calcDnfDamage(dmg, src, e);
  }
  /* ★ DNF 词条：伤害增加 + 属性强化（★v212 投篮百分比裁决不叠加装备词条，保证比例精确） */
  if(src && src.isPlayer && !blocked && !opt.hoopsBurst){
    const db = (src.dmgBonusPct || 0) / 100;
    const eb = (src.elemBonusPct || 0) / 100;
    if(db > 0 || eb > 0) dmg *= (1 + db + eb);
  }
  /* ★ 影刃「藏形匿影」：破隐之后的第一击必定暴击（只消耗一次）；★v171 支持 opt.forceCrit */
  const forced = !!(src && src.forceCrit) || !!opt.forceCrit;
  if(forced && src && src.forceCrit) src.forceCrit = false;
  const critChance = 0.15 + (src && src.critBonus ? src.critBonus : 0);
  /* ★★v112 炸弹全域引爆：伤害已由叠层公式算定，全屏怪要吃【一样】的数值，
     这里禁止 damageEnemy 再逐只掷随机暴击，否则同一份伤害会有的暴击有的不暴击。
     ★v212 投篮百分比裁决同样禁止暴击，保证命中就是 50% / 66.7% */
  const isCrit = (opt.noCrit || opt.hoopsBurst) ? false : (forced || (!blocked && Math.random() < critChance));
  /* ★ DNF 词条：暴击伤害 */
  let critMul = 1.8 + ((src && src.critDmgPct) || 0) / 100;
  /* ★ v57：影刃破隐后的强化暴击窗口，所有命中都吃到 ×3.0 */
  if(src && src.shadowCritUntil > (G.t||0)) critMul = src.shadowCritMul || 3.0;
  /* ★★ v64 状态连携增伤：目标处于「连携状态」（且已过施放者自身伤害窗口）时，
     后续技能命中额外增伤，实现 1+1>3。状态技本体伤害不吃自己的加成。 */
  let linkedName = '', linkedColor = '';
  if(src && src.isPlayer && !opt.hoopsBurst && e.statusMark && (G.t||0) >= (e.statusMark.armAt||0) && (G.t||0) < e.statusMark.until){
    dmg *= (1 + (e.statusMark.bonus || 0));
    linkedName = e.statusMark.name || '连携'; linkedColor = e.statusMark.color || '#ffd166';
  }
  const final = isCrit ? Math.round(dmg*critMul) : Math.round(dmg);
  if(linkedName) spawnText(e.x + 26, e.y - 30, 150 + e.h, '连携·' + linkedName, linkedColor, 18);
  /* ★ DNF 词条：附加伤害（独立追加一段） */
  let addVal = 0;
  if(src && src.isPlayer && !blocked && !opt.hoopsBurst && (src.addDmgPct || 0) > 0){
    addVal = Math.max(1, Math.round(final * (src.addDmgPct || 0) / 100));
    e.hp -= addVal;
  }
  e.hp -= final; e.hitFlash = 0.12; e.hurtT = blocked ? 0.05 : 0.15;
  /* ★★v119 元素被动：技能命中施加减速/灼烧/腐蚀，放大元素职业特色（普攻/引爆/吞噬爆发不触发） */
  if(!blocked && !opt.devourBurst && typeof applyElemPassive === 'function') applyElemPassive(e, src, opt, final + addVal);
  /* ★ 组队刷图：把「打的是哪只、掉了多少血」同步给队友（队友那份战场同步掉血，
     打死算各自的 —— 掉落各掉各的、互不影响） */
  try{ if(src && src.isPlayer && window.ONLINE && ONLINE.teamHit) ONLINE.teamHit(e, final + addVal, isCrit); }catch(err){}
  /* ★ 改进8: 伤害数字差异化 - 暴击更大更醒目 */
  const dmgText = (blocked?'':(isCrit?'暴击 ':''))+final+(isCrit?'!':'');
  const dmgSize = blocked?24:(isCrit?36:22);
  const dmgColor = blocked?'#88ccff':(isCrit?'#ff4444':'#ffe9a8');
  spawnText(e.x, e.y, 100+e.h, dmgText, dmgColor, dmgSize);
  if(addVal > 0) spawnText(e.x, e.y, 148+e.h, '附加 '+addVal, '#c98bff', 18);
  if(!blocked) playSound(isCrit ? 'crit' : 'impact');   /* ★v210 暴击专属音 */
  if(opt.kb && !blocked) e.kx = (Math.sign(e.x-src.x)||1)*opt.kb;
  if(opt.launch && !blocked){ e.launchT=0.5; e.vy=-500; e.h=Math.max(e.h,1); }
  if(!blocked){
    const _grade = hitFeedbackGrade(e, isCrit, opt);
    spawnParticles(e.x, e.y-e.h-50, isCrit?30:19, {color:isCrit?'#ff1111':'#aa0000', spMin:120, spMax:isCrit?560:360, lifeMin:0.3, lifeMax:0.8, sizeMin:2, sizeMax:7, grav:1500, vh:rand(50,220), isBlood:true});
    spawnParticles(e.x, e.y-e.h-50, 12, {color:'#fff', spMin:120, spMax:460, lifeMin:0.1, lifeMax:0.3, sizeMin:1, sizeMax:3.5, grav:600});
    /* ★v210 命中冲击星芒 + 更醒目的伤害数字弹跳 */
    hitImpactFx(e.x, e.y-e.h, _grade, isCrit?'#ffd9a0':'#ffffff');
    spawnText(e.x, e.y - e.h - 26, 0, isCrit?'✦':'');  /* 命中符号，强化落点 */
    addEffect('bloodStain', e.x+rand(-10,10), e.y+rand(-5,5), 3.0, {size:rand(15,30)});
    applyHitFeedback(_grade);
  }
  /* ★ Roguelike: 生命汲取 */
  if(src && src.lifesteal && src.lifesteal > 0 && src.isPlayer && src.hp !== undefined){
    const heal = Math.round(final * src.lifesteal);
    if(heal > 0){ src.hp = Math.min(src.maxHp, src.hp + heal); }
  }
  if(e.hp <= 0) killEnemy(e);
}
function killEnemy(e){
  if(!e.alive) return;
  e.alive = false; e.deathT = 0;
  playSound('explosion');
  /* ★ 词条：剧毒——死亡时喷出毒雾，近身者受创 */
  if(e.affix === 'venom'){
    addEffect('hitRing', e.x, e.y, 0.55, { color:'#8adf5a', r:150 });
    spawnParticles(e.x, e.y-40, 26, { color:'#9be36b', spMin:80, spMax:320, lifeMin:0.5, lifeMax:1.1, sizeMin:3, sizeMax:7, grav:420 });
    const pl = G.player;
    if(pl && !pl.dead && !pl.isPvp && Math.hypot(pl.x - e.x, pl.y - e.y) < 150) damagePlayer(Math.round(e.atk * 0.6));
  }
  spawnParticles(e.x, e.y-50, 40, {color:'#cc0000', spMin:150, spMax:600, lifeMin:0.4, lifeMax:1.2, sizeMin:3, sizeMax:8, grav:1500, vh:rand(100,300), isBlood:true});
  addEffect('bloodStain', e.x, e.y, 5.0, {size:rand(30,60)});
  applyHitFeedback(e.def && e.def.boss ? 'boss' : 'heavy');
  const p = G.player;
  G.combo += 1; G.comboTimer = 2.0 * (p.comboExtMul || 1); G.totalKills++;
  /* ★ 主线任务：击杀计数 */
  p.questKills = (p.questKills || 0) + 1;
  /* ★ v78 委托任务：按怪物类型单独累计（bounty） */
  p.questStats = p.questStats || {};
  p.questStats.kills = p.questStats.kills || {};
  if(e.typeKey) p.questStats.kills[e.typeKey] = (p.questStats.kills[e.typeKey] || 0) + 1;
  /* ★ Roguelike: 经验加成 */
  const expGain = Math.round(e.def.exp * 1.8 * (p.expMul || 1));
  p.exp += expGain; p.mp = Math.min(p.maxMp, p.mp+10);
  
  /* ★ 等级提升检测 */
  while(p.level < 60 && p.exp >= p.expNext){
    p.exp -= p.expNext;
    p.level++;
    p.expNext = getExpNeed(p.level);
    p.skillPoints = (p.skillPoints || 0) + SP_PER_LEVEL; // 每级获得固定技能点
    
    // ★ DNF式指数属性成长（写进本体快照，装备加成不参与成长滚雪球）
    const growth = getLevelGrowth(p.level);
    growBaseStat(p, 1.08, growth.hp, growth.mp);
    recalcPlayerStats();
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    
    spawnText(p.x, p.y - 120, 80, `升级！Lv.${p.level}`, '#ffd700', 24);
    spawnText(p.x, p.y - 90, 80, `技能点 +${SP_PER_LEVEL} (按U分配)`, '#c9a2ff', 16);
    spawnText(p.x, p.y - 60, 80, `获得${growth.hp}HP ${growth.mp}MP ${growth.atk}攻击`, '#9fe6ff', 14);
  }
  
  /* ★ 掉落系统 */
  if(!G.isPvp){
    const drops = rollEnemyDrops(e, G.levelIdx || 0);
    if(!G.drops) G.drops = [];
    for(let i = 0; i < drops.length; i++){
      const drop = drops[i];
      const dx = e.x + rand(-40, 40);
      const dy = e.y + rand(-20, 20);
      G.drops.push({
        x: dx, y: dy,
        vy: rand(-150, -50),
        vx: rand(-30, 30),
        type: drop.type,
        equip: drop.equip,
        prop: drop.prop,
        material: drop.material,
        gold: drop.amount,
        life: (e.def && e.def.boss) ? 900 : 25,   /* ★ BOSS 掉落长时间不消失，打完一定要能捡到 */
        bobPhase: rand(0, TAU),
        age: 0, magnet: false, magnetSpd: 0, magnetT: 0
      });
      // 掉落特效
      if(drop.type === 'equip'){
        spawnText(dx, dy-30, 80, '获得装备!', drop.equip.tierColor, 20);
        spawnParticles(dx, dy-20, 15, {color:drop.equip.tierColor, spMin:50, spMax:200, lifeMin:0.3, lifeMax:0.8, sizeMin:2, sizeMax:5, grav:-100});
        /* ★ 传说 / 史诗装备掉落：全屏仪式感演出（震屏 + 彩闪 + 星尘爆发 + 上行琶音） */
        const _tr = TIER_ORDER.indexOf(drop.equip.tier);
        if(_tr >= 4){
          const _isMy = drop.equip.tier === 'mythic';
          const _col = drop.equip.tierColor || '#ffd166';
          /* 冲击爆发：中心放射 + 慢落星尘 */
          spawnParticles(dx, dy-20, _isMy ? 42 : 26, {color:_col, spMin:120, spMax:_isMy?420:320, lifeMin:0.5, lifeMax:1.2, sizeMin:2, sizeMax:_isMy?6:4, grav:-40});
          spawnParticles(dx, dy-20, _isMy ? 18 : 10, {color:'#ffffff', spMin:200, spMax:460, lifeMin:0.25, lifeMax:0.6, sizeMin:1.5, sizeMax:3, grav:60});
          spawnText(dx, dy-58, _isMy ? 110 : 90, _isMy ? '★ 史 诗 装 备 ★' : '☆ 传 说 装 备 ☆', _col, _isMy ? 22 : 18);
          /* 震屏 + 品阶色闪屏（沿用全局受击演出机制） */
          G.shake = Math.max(G.shake, _isMy ? 15 : 9);
          G.flash = Math.max(G.flash, _isMy ? 0.30 : 0.16);
          G.hitFlashColor = _col;
          playSound('epicDrop');
        }
      }
    }
  }
}
function damagePlayer(dmg){
  const p = G.player;
  if(p.invuln > 0 || p.dead) return;
  /* ★ 藏形匿影：隐身中无法被怪物 / BOSS 命中 */
  if(p.stealthT > 0){ spawnText(p.x, p.y, 150, '匿影闪避', '#ff5fa2', 18); return; }
  /* ★ 格挡机制：在格挡窗口内受击触发格挡 */
  if(p.parryActive){
    /* 成功格挡！ */
    playSound('impact');
    spawnText(p.x, p.y, 150, '格挡！', '#ffd700', 32);
    spawnParticles(p.x, p.y-60, 25, {color:'#ffd700', spMin:100, spMax:350, lifeMin:0.3, lifeMax:0.7, sizeMin:3, sizeMax:7, grav:-100});
    addEffect('hitRing', p.x, p.y, 0.4, {color:'#ffd700', r:60});
    G.shake = Math.max(G.shake, 12); G.flash = 0.2; G.hitFlashColor = '#ffd700'; fxHitstop(0.1);
    /* 格挡后反击：短暂无敌并回复少量生命 */
    p.invuln = 0.8;
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.05));
    /* 眩晕附近敌人 */
    for(const e of G.enemies){
      if(!e.alive) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      if(dx*dx + dy*dy < 150*150){
        e.hurtT = abnDur(0.8); /* ★v210 格挡眩晕0.4秒 */
        e.kx = Math.sign(dx) * 200;
        spawnText(e.x, e.y, 100, '眩晕!', '#ffd700', 20);
      }
    }
    return; /* 不受到伤害 */
  }
  /* ★ Roguelike: 伤害减免 */
  const dmgReduction = p.damageReduction || 0;
  /* ★ 防御力减伤（装备强化/增幅提升防御后更耐打）
     v47：分母常数 30×等级 → 24×等级、上限 70% → 75%。
     原因：60 级时分母里的 1800 把高防玩家的收益稀释得很厉害，
     堆到 5000 防御也只减 60%，和「一身 +15」的投入完全不成比例。 */
  const pdef = Math.max(0, p.def || 0);
  const defRed = Math.min(0.75, pdef / (pdef + 400 + 24 * (p.level || 1)));
  /* ★ 吞吞兽1技能反噬护甲：护盾期内受技能伤害 -20% */
  const shieldMul = (p.devourShieldUntil && (G.t||0) < p.devourShieldUntil) ? 0.8 : 1;
  /* ★ 篮球终结者1技能施法期间：10%伤害减免（霸体站桩，非无敌） */
  const castMul = (p.castReduceUntil && (G.t||0) < p.castReduceUntil) ? 0.9 : 1;
  /* ★v194 狼毫笔临摹「凝神」：在米字格书写期间受到伤害 -60% */
  const paintMul = (p.painterFocusUntil && (G.t||0) < p.painterFocusUntil) ? 0.4 : 1;
  let finalDmg = Math.max(1, Math.round(dmg * shieldMul * castMul * paintMul * (1 - dmgReduction) * (1 - defRed)));
  /* ★ v47 防秒杀护栏 —— 单次受击最多打掉 50% 生命上限
     为什么必须加：秘境 Boss 的攻击基数是普通关的十余倍
     （如鲲鹏 445 × bossAtkMul 21.5 × 难度倍率），再乘技能倍率（最高 ×4.5）
     可以打出十万级伤害，对没打满防御的玩家就是「进本即死」，没有任何操作空间。
     现在任何一击最多扣半管血：至少能看见血条、能反应、能喝药、能闪，
     但残血时该死死，不会变成无敌。
     PK 不受影响（PVP 本来就有按血量比例的伤害预算）。 */
  if(!(G && G.isPvp) && p.maxHp && p.maxHp > 0){
    const _dmgCap = Math.max(1, Math.round(p.maxHp * 0.5));
    if(finalDmg > _dmgCap) finalDmg = _dmgCap;
  }
  p.hp -= finalDmg; p.invuln = 0.6; p.hitFlash = 0.18; p.hurtT = 0.2;
  playSound('heroHurt');   /* ★v210 专属受击音 */
  /* ★★v210 被打击感强化：更猛的震屏 + 短顿帧 + 深红闪屏 + 击退 + 命中冲击星芒 */
  G.shake = Math.max(G.shake, 15); G.flash = 0.38; G.hitFlashColor = '#ff3b30';
  fxHitstop(0.06);
  hitImpactFx(p.x, p.y-40, 'crit', '#ff8a7a');
  spawnText(p.x, p.y, 140, '-'+finalDmg, '#ff5a4a', 30);
  spawnParticles(p.x, p.y-50, 22, {color:'#cc0000', spMin:120, spMax:360, lifeMin:0.3, lifeMax:0.8, sizeMin:2, sizeMax:6, grav:1500, vh:rand(50,180), isBlood:true});
  addEffect('bloodStain', p.x, p.y, 2.0, {size:rand(10,20)});
  /* ★ v47 濒死护体：一击之后血量掉到 20% 以下，给 0.9 秒无敌
     避免「被同一套连段两段带走」，也留出喝药 / 闪避的时间窗口（PVP 不加） */
  if(!(G && G.isPvp) && p.hp > 0 && p.hp < p.maxHp * 0.2){
    if(p.invuln < 0.9) p.invuln = 0.9;
    spawnText(p.x, p.y - 168, 150, '濒 死 · 护 体', '#ffd166', 20);
  }
  if(p.hp <= 0){
    /* ★v177 尸王血爪·不死尸变：第一次血量归零原地复活 */
    if(typeof jiangshiTryRevive === 'function' && jiangshiTryRevive(p)) return;
    p.hp = 0; p.dead = true;
    if(!G.isPvp && !(window.REVIVE && REVIVE.ask())) gameState = 'gameover';
  }
}

