/* ===== 关卡配置：子地图系统 =====
   ★ 每个章节拆分为 2~3 个子地图，每个子地图有独立 Boss。
   ★ 等级跟着任务走：子地图的等级范围紧密衔接，玩家沿任务线自然升级。
   ★ 怪物投放原則：按"人形 → 野兽 → 阴兵 → 妖怪 → 魔兽 → 神兽 → 魔"的叙事递进。
   ★ bossPool：主 BOSS + 轮回轮换池，让每个有辨识度的角色都有机会当领主。

   索引总览：
   0~1   乱石岗（第一章·外围 / 匪寨）        Lv.1~7
   2~3   野狼谷（第二章·谷口 / 狼巢）        Lv.7~13
   4~6   阴兵道（第三章·前道 / 冥桥 / 幽室）  Lv.13~22
   7~9   妖魔岭（第四章·外岭 / 毒沼 / 妖窟）  Lv.22~31
   10~12 万兽谷（第五章·谷地 / 兽穴 / 麒麟崖）Lv.31~41
   13~15 幽冥殿（第六章·前殿 / 魔将殿 / 密库）Lv.41~51
   16~17 天雷峰（第七章·山脚 / 峰顶）        Lv.51~57
   18~19 魔尊殿（第八章·前厅 / 魔尊殿）      Lv.57~60
   20~23 终局四窟（落霞古渡 / 枯骨佛窟 / 焚天火窟 / 太墟剑冢）
   24~28 秘境五境
   ============================================================ */
const LEVEL_TEMPLATES = [
  /* ── 第一章 · 乱石岗（Lv.1~7）── 纯人形山贼，新手教学 ── */
  { name:'乱石岗·外围', desc:'山贼在外围设了哨卡，先拿他们练手', theme:0, minLevel:1, maxLevel:3,
    waves:[
      ['bandit','bandit','bandit','bandit','bandit'],
      ['bandit','bandit','bandit','bandit','brute','bandit'],
      ['bandit','bandit','brute','brute','assassin','bandit']
    ],
    boss:'bandit', bossName:'山贼哨兵', bossPool:['bandit','brute'],
    bossHpMul:6.0, bossAtkMul:1.6, bossScaleMul:1.6 },

  { name:'乱石岗·匪寨', desc:'山贼的老巢，寨主就在里面', theme:0, minLevel:4, maxLevel:7,
    waves:[
      ['bandit','bandit','brute','brute','assassin','bandit','assassin'],
      ['bandit','bandit','brute','brute','assassin','assassin','bandit','brute'],
      ['bandit','brute','brute','assassin','assassin','assassin','bandit','brute','brute']
    ],
    boss:'boss', bossName:'寨主·刀疤', bossPool:['boss'],
    bossHpMul:9.0, bossAtkMul:2.3, bossScaleMul:2.1 },

  /* ── 第二章 · 野狼谷（Lv.7~13）── 野兽登场 ── */
  { name:'野狼谷·谷口', desc:'狼群在谷口徘徊，注意它们的突进', theme:0, minLevel:7, maxLevel:9,
    waves:[
      ['wolf','wolf','wolf','wolf','wolf'],
      ['wolf','wolf','wolf','bandit','wolf','bandit','wolf'],
      ['wolf','wolf','bandit','brute','wolf','wolf','bandit']
    ],
    boss:'wolf', bossName:'灰狼头领', bossPool:['wolf','bear'],
    bossHpMul:8.0, bossAtkMul:2.0, bossScaleMul:1.8 },

  { name:'野狼谷·狼巢', desc:'狼巢深处，巨熊也在觊觎', theme:0, minLevel:10, maxLevel:13,
    waves:[
      ['wolf','wolf','wolf','brute','brute','wolf'],
      ['wolf','wolf','brute','brute','assassin','wolf','wolf','bandit'],
      ['wolf','wolf','wolf','brute','brute','assassin','wolf','wolf','bandit']
    ],
    boss:'bear', bossName:'巨熊王', bossPool:['bear'],
    bossHpMul:11.0, bossAtkMul:2.6, bossScaleMul:2.3 },

  /* ── 第三章 · 阴兵道（Lv.13~22）── 不死系，远程与幽灵 ── */
  { name:'阴兵道·前道', desc:'阴兵借道，鬼火引路', theme:0, minLevel:13, maxLevel:15,
    waves:[
      ['ghost','ghost','skeleton','skeleton','bat','ghost'],
      ['ghost','skeleton','skeleton','bat','bat','demon_soldier','ghost'],
      ['ghost','ghost','skeleton','skeleton','demon_soldier','bat','ghost']
    ],
    boss:'ghost', bossName:'鬼火引路者', bossPool:['ghost','bat'],
    bossHpMul:10.0, bossAtkMul:2.4, bossScaleMul:1.9 },

  { name:'阴兵道·冥桥', desc:'冥桥之上，骷髅将军镇守', theme:0, minLevel:16, maxLevel:18,
    waves:[
      ['ghost','ghost','skeleton','skeleton','demon_soldier','demon_soldier','bat','ghost'],
      ['skeleton','skeleton','demon_soldier','demon_soldier','ghost','ghost','bat','bat','skeleton'],
      ['skeleton','ghost','demon_soldier','demon_soldier','ghost','bat','skeleton','bat','ghost']
    ],
    boss:'skeleton', bossName:'骷髅将军', bossPool:['skeleton'],
    bossHpMul:12.5, bossAtkMul:2.9, bossScaleMul:2.4 },

  { name:'阴兵道·幽室', desc:'幽室深处，阴兵队长列阵以待', theme:0, minLevel:19, maxLevel:22,
    waves:[
      ['skeleton','skeleton','demon_soldier','demon_soldier','ghost','ghost','bat','bat'],
      ['demon_soldier','demon_soldier','skeleton','ghost','ghost','bat','skeleton','demon_soldier'],
      ['demon_soldier','demon_soldier','demon_soldier','skeleton','ghost','ghost','bat','bat','skeleton','demon_soldier']
    ],
    boss:'demon_soldier', bossName:'阴兵队长', bossPool:['demon_soldier','skeleton'],
    bossHpMul:13.5, bossAtkMul:3.0, bossScaleMul:2.3 },

  /* ── 第四章 · 妖魔岭（Lv.22~31）── 妖怪系，毒与幻术 ── */
  { name:'妖魔岭·外岭', desc:'妖气弥漫，狐妖出没', theme:1, minLevel:22, maxLevel:24,
    waves:[
      ['fox','fox','spider','spider','snake'],
      ['fox','fox','spider','snake','snake','scorpion','fox'],
      ['fox','spider','spider','snake','scorpion','fox','fox']
    ],
    boss:'fox', bossName:'狐妖', bossPool:['fox','snake'],
    bossHpMul:12.0, bossAtkMul:2.7, bossScaleMul:2.0 },

  { name:'妖魔岭·毒沼', desc:'毒沼深处，蛛母织网', theme:1, minLevel:25, maxLevel:27,
    waves:[
      ['fox','spider','spider','snake','scorpion','scorpion','tree_demon','fox'],
      ['fox','fox','snake','snake','scorpion','scorpion','tree_demon','tree_demon','spider'],
      ['spider','spider','snake','scorpion','scorpion','tree_demon','tree_demon','fox','fox']
    ],
    boss:'spider', bossName:'蛛母', bossPool:['spider','tree_demon'],
    bossHpMul:13.0, bossAtkMul:2.9, bossScaleMul:2.2 },

  { name:'妖魔岭·妖窟', desc:'妖窟最深处，九尾妖狐的真身', theme:1, minLevel:28, maxLevel:31,
    waves:[
      ['fox','fox','snake','snake','scorpion','scorpion','tree_demon','tree_demon'],
      ['fox','spider','spider','tree_demon','tree_demon','snake','scorpion','fox','fox'],
      ['fox','fox','spider','tree_demon','tree_demon','snake','snake','scorpion','scorpion','fox']
    ],
    boss:'fox', bossName:'九尾妖狐', bossPool:['fox','tree_demon'],
    bossHpMul:15.0, bossAtkMul:3.2, bossScaleMul:2.5 },

  /* ── 第五章 · 万兽谷（Lv.31~41）── 魔兽，高速与高伤 ── */
  { name:'万兽谷·谷地', desc:'魔兽聚集，兽吼震天', theme:0, minLevel:31, maxLevel:33,
    waves:[
      ['tiger','tiger','wolf','wolf','bear'],
      ['tiger','tiger','bear','bear','eagle','eagle','wolf'],
      ['tiger','bear','bear','snake','eagle','tiger','wolf']
    ],
    boss:'tiger', bossName:'猛虎王', bossPool:['tiger','bear'],
    bossHpMul:14.0, bossAtkMul:3.1, bossScaleMul:2.4 },

  { name:'万兽谷·兽穴', desc:'兽穴深处，远古青龙盘踞', theme:0, minLevel:34, maxLevel:37,
    waves:[
      ['tiger','tiger','bear','bear','eagle','eagle','dragon','tiger'],
      ['tiger','bear','bear','eagle','dragon','tiger','wolf','wolf','eagle'],
      ['tiger','tiger','dragon','bear','eagle','eagle','tiger','tiger','wolf']
    ],
    boss:'dragon', bossName:'远古青龙', bossPool:['dragon','qilin'],
    bossHpMul:16.0, bossAtkMul:3.4, bossScaleMul:2.7 },

  { name:'万兽谷·麒麟崖', desc:'麒麟崖上，火麒麟怒视来者', theme:0, minLevel:38, maxLevel:41,
    waves:[
      ['tiger','tiger','dragon','dragon','eagle','eagle','qilin','tiger'],
      ['dragon','dragon','qilin','tiger','eagle','tiger','bear','bear','eagle'],
      ['tiger','dragon','dragon','qilin','qilin','eagle','eagle','tiger','tiger','dragon']
    ],
    boss:'qilin', bossName:'火麒麟', bossPool:['qilin','dragon','phoenix'],
    bossHpMul:17.5, bossAtkMul:3.6, bossScaleMul:2.8 },

  /* ── 第六章 · 幽冥殿（Lv.41~51）── 阴兵精锐，法系压制 ── */
  { name:'幽冥殿·前殿', desc:'阴兵列阵，前殿守卫森严', theme:1, minLevel:41, maxLevel:43,
    waves:[
      ['demon_soldier','demon_soldier','demon_soldier','ghost','ghost','skeleton'],
      ['demon_soldier','demon_soldier','demon_mage','skeleton','skeleton','ghost','demon_mage'],
      ['demon_soldier','demon_soldier','demon_mage','ghost','ghost','skeleton','demon_mage']
    ],
    boss:'demon_soldier', bossName:'幽冥守卫', bossPool:['demon_soldier','skeleton'],
    bossHpMul:15.0, bossAtkMul:3.2, bossScaleMul:2.3 },

  { name:'幽冥殿·魔将殿', desc:'魔将殿中，阴兵魔将法力无边', theme:1, minLevel:44, maxLevel:47,
    waves:[
      ['demon_soldier','demon_mage','demon_mage','ghost','ghost','dragon'],
      ['demon_soldier','demon_mage','demon_mage','demon_mage','dragon','dragon','ghost','ghost'],
      ['demon_mage','demon_mage','demon_soldier','dragon','dragon','ghost','ghost','skeleton']
    ],
    boss:'demon_mage', bossName:'阴兵魔将', bossPool:['demon_mage','fire_god'],
    bossHpMul:16.5, bossAtkMul:3.5, bossScaleMul:2.5 },

  { name:'幽冥殿·密库', desc:'密库深处，幽冥殿主亲自出手', theme:1, minLevel:48, maxLevel:51,
    waves:[
      ['demon_mage','demon_mage','demon_mage','dragon','dragon','ghost','ghost'],
      ['demon_soldier','demon_mage','demon_mage','dragon','dragon','ghost','ghost','skeleton'],
      ['demon_mage','demon_mage','demon_mage','demon_mage','dragon','dragon','ghost','ghost','skeleton','demon_soldier']
    ],
    boss:'demon_mage', bossName:'幽冥殿主', bossPool:['demon_mage','fire_god'],
    bossHpMul:18.0, bossAtkMul:3.7, bossScaleMul:2.6 },

  /* ── 第七章 · 天雷峰（Lv.51~57）── 神兽，全屏技能 ── */
  { name:'天雷峰·山脚', desc:'神兽降世，天威难测', theme:2, minLevel:51, maxLevel:53,
    waves:[
      ['phoenix','phoenix','qilin','eagle','eagle','qilin'],
      ['phoenix','phoenix','qilin','qilin','dragon','eagle','dragon'],
      ['phoenix','qilin','qilin','dragon','eagle','eagle','dragon']
    ],
    boss:'phoenix', bossName:'雷兽·朱雀', bossPool:['phoenix','qilin'],
    bossHpMul:17.0, bossAtkMul:3.6, bossScaleMul:2.6 },

  { name:'天雷峰·峰顶', desc:'峰顶雷云翻滚，天神·雷神在此', theme:2, minLevel:54, maxLevel:57,
    waves:[
      ['phoenix','phoenix','qilin','qilin','dragon','dragon','eagle','eagle'],
      ['phoenix','qilin','dragon','dragon','qilin','eagle','phoenix','phoenix'],
      ['phoenix','phoenix','qilin','qilin','dragon','dragon','eagle','eagle','thunder_god']
    ],
    boss:'thunder_god', bossName:'天神·雷神', bossPool:['thunder_god','fire_god'],
    bossHpMul:19.0, bossAtkMul:3.9, bossScaleMul:2.8 },

  /* ── 第八章 · 魔尊殿（Lv.57~60）── 终极 ── */
  { name:'魔尊殿·前厅', desc:'魔尊殿前，护卫拦路', theme:1, minLevel:57, maxLevel:59,
    waves:[
      ['demon_mage','demon_mage','demon_soldier','demon_soldier','ghost'],
      ['demon_mage','demon_mage','demon_soldier','dragon','ghost','ghost','dragon'],
      ['demon_mage','demon_mage','demon_mage','dragon','dragon','tiger','tiger']
    ],
    boss:'dark_lord', bossName:'魔尊护卫', bossPool:['dark_lord','demon_mage'],
    bossHpMul:20.0, bossAtkMul:4.1, bossScaleMul:2.8 },

  { name:'魔尊殿·魔尊殿', desc:'魔尊降临，终极一战', theme:1, minLevel:60, maxLevel:60,
    waves:[
      ['dragon','dragon','dragon','demon_mage','demon_mage','qilin','qilin','phoenix'],
      ['demon_mage','demon_mage','dragon','dragon','phoenix','qilin','tiger','tiger'],
      ['dragon','dragon','dragon','demon_mage','demon_mage','qilin','qilin','phoenix','dark_lord']
    ],
    boss:'dark_lord', bossName:'魔尊', bossPool:['dark_lord'],
    bossHpMul:24.0, bossAtkMul:4.6, bossScaleMul:3.2 },

  /* ============================================================
     ★ 终局四窟（索引 20~23）：给满级玩家准备的挑战线
     世界观：九灯之外还有「灯外之地」，那里的东西不认灯。
     ============================================================ */
  { name:'落霞古渡', desc:'渡口无舟，只有撑船的影子', theme:3, minLevel:56, maxLevel:60,
    waves:[
      ['ghost_wraith','ghost_wraith','bandit_archer','bandit_archer','demon_soldier'],
      ['ghost_wraith','ghost_wraith','demon_soldier','demon_soldier','spider','bandit_archer'],
      ['ghost_wraith','ghost_wraith','ghost_wraith','spider','spider','demon_mage','bandit_archer'],
      ['ghost_wraith','ghost_wraith','spider','spider','demon_mage','demon_mage','demon_soldier','demon_soldier']
    ],
    boss:'spider_queen', bossName:'渡口·蛛后', bossPool:['spider_queen','fox'],
    bossHpMul:17.0, bossAtkMul:3.7, bossScaleMul:2.6 },

  { name:'枯骨佛窟', desc:'佛前无香，只有骨', theme:4, minLevel:57, maxLevel:60,
    waves:[
      ['skeleton_mage','skeleton','skeleton','ghost_wraith','tree_demon'],
      ['skeleton_mage','skeleton_mage','skeleton','ghost_wraith','ghost_wraith','tree_demon'],
      ['skeleton_mage','skeleton_mage','skeleton','skeleton','tree_demon','tree_demon','ghost_wraith'],
      ['skeleton_mage','skeleton_mage','skeleton_mage','tree_demon','tree_demon','ghost_wraith','ghost_wraith','skeleton']
    ],
    boss:'skeleton_mage', bossName:'佛窟·骨咒师', bossPool:['skeleton_mage','skeleton'],
    bossHpMul:16.0, bossAtkMul:3.6, bossScaleMul:2.5 },

  { name:'焚天火窟', desc:'岩在烧，气在烧，你也在烧', theme:5, minLevel:58, maxLevel:60,
    waves:[
      ['dragon_flame','dragon_flame','demon_mage','demon_mage','phoenix_dark'],
      ['dragon_flame','dragon_flame','phoenix_dark','phoenix_dark','demon_mage','demon_soldier'],
      ['dragon_flame','dragon_flame','dragon_flame','phoenix_dark','demon_mage','demon_mage','demon_soldier'],
      ['dragon_flame','dragon_flame','dragon_flame','phoenix_dark','phoenix_dark','demon_mage','demon_mage','demon_soldier']
    ],
    boss:'dragon_flame', bossName:'火窟·赤炎龙', bossPool:['dragon_flame','fire_god','phoenix_dark'],
    bossHpMul:18.0, bossAtkMul:3.9, bossScaleMul:2.7 },

  { name:'太墟剑冢', desc:'万剑插地，剑柄朝天，像一片没有叶子的林', theme:6, minLevel:59, maxLevel:60,
    waves:[
      ['tiger_thunder','tiger_thunder','phoenix_dark','demon_mage','demon_mage'],
      ['tiger_thunder','tiger_thunder','phoenix_dark','phoenix_dark','dragon_flame','demon_soldier'],
      ['tiger_thunder','tiger_thunder','dragon_flame','dragon_flame','phoenix_dark','demon_mage','demon_mage'],
      ['tiger_thunder','tiger_thunder','tiger_thunder','dragon_flame','dragon_flame','phoenix_dark','phoenix_dark','demon_mage']
    ],
    boss:'void_lord', bossName:'灯外之物·墟主', bossPool:['void_lord','dark_lord'],
    bossHpMul:24.0, bossAtkMul:4.8, bossScaleMul:3.3 },

  /* ============================================================
     ★ 秘境五境（索引 24~28）：50 级准入，Boss 难度约为对应
     等级普通 Boss 的 10 倍，小怪少而精，传说/史诗掉率大增。
     ============================================================ */
  { name:'秘境·子夜鬼门', desc:'子时已到，门后没有活人', theme:1, minLevel:50, maxLevel:60, isAbyss:true,
    waves:[
      ['zrat','zrat','ghost','ghost','bat'],
      ['zrat','zrat','skeleton','bat','bat','ghost']
    ],
    boss:'abthunder', bossName:'子帝·玄夜雷君', bossPool:['abthunder'],
    bossHpMul:117.0, bossAtkMul:7.05, bossScaleMul:3.4,
    enemyHpMul:2.7, enemyAtkMul:1.07, enemySpdMul:1.2 },

  { name:'秘境·丑牛铁壁', desc:'牛角撞碎过三次城门', theme:0, minLevel:52, maxLevel:60, isAbyss:true,
    waves:[
      ['zox','zox','zboar','zboar','brute'],
      ['zox','zboar','zboar','brute','brute','zgoat']
    ],
    boss:'abbull', bossName:'丑罡·铁壁牛魔', bossPool:['abbull'],
    bossHpMul:150.0, bossAtkMul:9.0, bossScaleMul:3.8,
    enemyHpMul:3.0, enemyAtkMul:1.17, enemySpdMul:1.1 },

  { name:'秘境·寅虎啸林', desc:'虎啸过处，连风都跪着走', theme:0, minLevel:54, maxLevel:60, isAbyss:true,
    waves:[
      ['zrabbit','zrabbit','zdog','zdog','tiger'],
      ['zrabbit','zdog','zdog','tiger','tiger','zrat']
    ],
    boss:'abtiger', bossName:'寅啸·风虎麒麟', bossPool:['abtiger'],
    bossHpMul:173.0, bossAtkMul:10.5, bossScaleMul:3.6,
    enemyHpMul:3.3, enemyAtkMul:1.27, enemySpdMul:1.35 },

  { name:'秘境·辰渊龙墟', desc:'龙骨为山，龙血为河', theme:2, minLevel:56, maxLevel:60, isAbyss:true,
    waves:[
      ['zhorse','zhorse','zrooster','zrooster','zgoat'],
      ['zhorse','zrooster','zrooster','zgoat','zgoat','dragon']
    ],
    boss:'abdragon', bossName:'辰帝·渊火龙皇', bossPool:['abdragon'],
    bossHpMul:207.0, bossAtkMul:12.45, bossScaleMul:3.9,
    enemyHpMul:3.7, enemyAtkMul:1.4, enemySpdMul:1.25 },

  { name:'秘境·巳狱毒渊', desc:'井底的东西比秘境更老', theme:1, minLevel:58, maxLevel:60, isAbyss:true,
    waves:[
      ['zmonkey','zmonkey','snake','snake','scorpion'],
      ['zmonkey','snake','snake','scorpion','scorpion','zdog']
    ],
    boss:'abserpent', bossName:'巳祖·万毒蛇渊', bossPool:['abserpent'],
    bossHpMul:253.0, bossAtkMul:15.0, bossScaleMul:4.0,
    enemyHpMul:4.0, enemyAtkMul:1.5, enemySpdMul:1.3 },

  /* ============================================================
     ★ 秘境新三境（索引 29~31）：60 级准入的终极秘境，
       三只上古神话凶兽坐镇（参考玄幻名篇里的经典 Boss 形象）。
       烛龙——睁眼为昼闭眼为夜；饕餮——食尽万物的贪兽；鲲鹏——北冥垂天之翼。
       难度在五境之上：Boss 血/攻按 1.15/1.32/1.53 倍梯度递进。
     ============================================================ */
  { name:'秘境·烛龙阴渊', desc:'它睁开眼，白天就结束了', theme:2, minLevel:60, maxLevel:60, isAbyss:true,
    waves:[
      ['zdog','zdog','ghost','ghost','zhorse'],
      ['zdog','ghost','ghost','zhorse','zhorse','dragon_flame']
    ],
    boss:'abzhulong', bossName:'烛帝·烛九阴', bossPool:['abzhulong'],
    bossHpMul:292.0, bossAtkMul:17.0, bossScaleMul:4.1,
    enemyHpMul:4.2, enemyAtkMul:1.55, enemySpdMul:1.3 },

  { name:'秘境·饕餮蚀界', desc:'它的胃里装着一整个王朝', theme:1, minLevel:60, maxLevel:60, isAbyss:true,
    waves:[
      ['zboar','zboar','zox','zox','zgoat'],
      ['zboar','zox','zox','zgoat','zgoat','brute']
    ],
    boss:'abtaotie', bossName:'凶兽·饕餮', bossPool:['abtaotie'],
    bossHpMul:335.0, bossAtkMul:19.0, bossScaleMul:4.2,
    enemyHpMul:4.5, enemyAtkMul:1.62, enemySpdMul:1.25 },

  { name:'秘境·北冥鲲鹏', desc:'垂天之云落下来的时候，记得抬头', theme:2, minLevel:60, maxLevel:60, isAbyss:true,
    waves:[
      ['zhorse','zhorse','eagle','eagle','zrooster'],
      ['zhorse','eagle','eagle','zrooster','zrooster','phoenix_dark']
    ],
    boss:'abkunpeng', bossName:'北冥·鲲鹏', bossPool:['abkunpeng'],
    bossHpMul:388.0, bossAtkMul:21.5, bossScaleMul:4.3,
    enemyHpMul:4.8, enemyAtkMul:1.7, enemySpdMul:1.4 }
];

/* ============================================================
   ★★ v78 世界地图重构：章节 → 关卡 → 房间 三层结构
   —— 关卡索引保持不变（老存档 clearedLevels / 任务 level 引用不失效），
      只在其上叠加「大区」与「房间计划」两层元数据。
   ============================================================ */
const MAP_REGIONS = [
  { id:'luanshi',  chapter:'第一章', name:'乱石岗',   from:0,  to:1,  color:'#c9a227', desc:'匪寨哨卡，拾灯人第一课' },
  { id:'wolfvale', chapter:'第二章', name:'野狼谷',   from:2,  to:3,  color:'#a8d08d', desc:'狼群与巨熊的领地' },
  { id:'ghostway', chapter:'第三章', name:'阴兵道',   from:4,  to:6,  color:'#7fc8ff', desc:'冥桥幽室，不死不认灯' },
  { id:'demonhill',chapter:'第四章', name:'妖魔岭',   from:7,  to:9,  color:'#c9a2ff', desc:'狐火与毒沼，幻术丛生' },
  { id:'beastvale',chapter:'第五章', name:'万兽谷',   from:10, to:12, color:'#ffb36b', desc:'魔兽、青龙与火麒麟' },
  { id:'darkhall', chapter:'第六章', name:'幽冥殿',   from:13, to:15, color:'#8b9dff', desc:'阴兵精锐，法压全场' },
  { id:'thunder',  chapter:'第七章', name:'天雷峰',   from:16, to:17, color:'#ffe066', desc:'神兽降世，天威难测' },
  { id:'lordhall', chapter:'第八章', name:'魔尊殿',   from:18, to:19, color:'#ff6a7a', desc:'灯影尽头，最后一战' },
  { id:'outside',  chapter:'终章',   name:'灯外之地', from:20, to:23, color:'#7de6ff', desc:'九灯之外，不认灯的东西' },
  { id:'abyss',    chapter:'秘境',   name:'秘境八境', from:24, to:31, color:'#b06bff', desc:'子夜鬼门后的八道试炼' }
];
function regionOfLevel(levelIdx){
  const i = Math.max(0, levelIdx | 0);
  for(let k = 0; k < MAP_REGIONS.length; k++){
    const r = MAP_REGIONS[k];
    if(i >= r.from && i <= r.to) return r;
  }
  return MAP_REGIONS[MAP_REGIONS.length - 1];
}
/* ★★v126 房间空间方向：天雷峰逐层向上攀爬，幽冥殿逐层向下坠落，其余水平推进。
   dir 表示「从这个房间出去到下一间」的方向；最后一间领主殿无出口(dir='end')。 */
const REGION_ROOM_DIR = {
  thunder:'up',     /* 天雷峰：山脚 → 半山 → 雷云 → 峰顶 */
  darkhall:'down',  /* 幽冥殿：前殿 → 暗宫 → 魔将殿/密库 */
  abyss:'down'      /* 秘境八境：逐层深入地渊 */
};
function roomDirection(levelIdx, roomIdx, roomCount){
  let dir = 'right';
  try{
    const rid = regionOfLevel(levelIdx).id;
    dir = REGION_ROOM_DIR[rid] || 'right';
  }catch(e){ dir = 'right'; }
  if(roomIdx >= roomCount - 1) return 'end';   /* 领主殿不再有出口 */
  return dir;
}
/* 楼层名：用于攀爬/坠落演出的层数文字 */
const ROOM_FLOOR_NAMES = {
  up:['山脚','半山平台','雷云天阶','峰顶云海','天巅'],
  down:['殿前','地宫一层','地宫二层','幽冥深处','万劫渊底']
};

/* 房间类型：每种房间有独立目标与奖励节奏，避免「一路清怪到 BOSS」的单调 */
const ROOM_KINDS = {
  normal:   { name:'巡守',   color:'#93a9bd', icon:'·', desc:'清剿守卫，推进下一间' },
  elite:    { name:'精英',   color:'#ff8a5a', icon:'★', desc:'精英坐镇，血量攻击大幅提升' },
  timed:    { name:'限时',   color:'#ffd166', icon:'⏱', desc:'限时清场，达标额外赏金' },
  treasure: { name:'宝库',   color:'#7fe0b0', icon:'◆', desc:'守财之敌，额外金币与材料' },
  hidden:   { name:'密室',   color:'#c9a2ff', icon:'?', desc:'隐秘房间，稀有掉落加成' },
  midboss:  { name:'副将',   color:'#ff9f6b', icon:'✦', desc:'守关副将，先行拦路' },
  boss:     { name:'领主',   color:'#ff5a6e', icon:'☠', desc:'BOSS 驻地，通关判定' }
};

/* 房间计划：按关卡索引确定性生成，同一关每次进入房间构成一致（便于刷图与任务计数） */
function buildRoomPlan(tpl, levelIdx, chapter, isAbyss){
  const roomCount = isAbyss ? 4 : (levelIdx < 4 ? 4 : (levelIdx < 16 ? 5 : 6));
  const rooms = [];
  const pool = (tpl && tpl.waves && tpl.waves.length) ? tpl.waves : [['bandit']];
  for(let k = 0; k < roomCount - 1; k++){
    const r = wRnd(levelIdx * 131 + k * 17 + 7);
    let kind = 'normal';
    if(k === 0) kind = r < 0.22 ? 'elite' : 'normal';
    else if(k === 1) kind = r < 0.34 ? 'elite' : (r < 0.68 ? 'timed' : 'hidden');
    else if(k === 2 && roomCount >= 5) kind = r < 0.50 ? 'treasure' : (r < 0.72 ? 'hidden' : 'normal');
    else if(k === 3 && roomCount >= 6) kind = r < 0.48 ? 'elite' : 'timed';
    else kind = r < 0.16 ? 'elite' : 'normal';
    if(isAbyss && k === 0) kind = 'elite';       /* 秘境进门就是硬仗 */
    /* ★ 副将房：中段出现领主的先锋，让 BOSS 不在「永远是最后一间」之外毫无铺垫 */
    if(!isAbyss && k >= 2 && roomCount >= 5 && r < 0.24) kind = 'midboss';
    const src = (kind === 'midboss') ? [tpl.boss] : (pool[k % pool.length] || pool[0]);
    rooms.push({
      kind: kind,
      name: ROOM_KINDS[kind].name + '间',
      enemies: src.slice(),
      mini: kind === 'midboss',
      timeLimit: kind === 'timed' ? (48 + Math.min(60, levelIdx * 2)) : 0,
      roomIdx: k,
      dir: roomDirection(levelIdx, k, roomCount),   /* ★v126 出口方向 */
      floor: k                                       /* ★v126 楼层序号 */
    });
  }
  rooms.push({
    kind:'boss', name:'领主殿', enemies:[tpl.boss],
    timeLimit:0, roomIdx: roomCount - 1, boss:true,
    dir:'end', floor: roomCount - 1                  /* ★v126 终点领主殿 */
  });
  return rooms;
}

/* 无限关卡生成函数 */
function getLevelConfig(levelIdx){
  const TPL_N = LEVEL_TEMPLATES.length;
  const template = LEVEL_TEMPLATES[levelIdx % TPL_N];
  /* ★ 秘境五境：数值已按 ×10 难度写死在模板里，这里直通并给掉落加成 */
  if(template && template.isAbyss){
    const abRooms = buildRoomPlan(template, levelIdx, 0, true);
    const abWaveCount = abRooms.length;
    return {
      name: template.name,
      desc: template.desc,
      theme: template.theme,
      region: regionOfLevel(levelIdx),
      rooms: abRooms,
      roomCount: abWaveCount,
      roomPlan: abRooms,
      waves: abRooms.map(function(r){ return r.enemies.slice(); }),
      boss: template.boss,
      bossName: template.bossName,
      bossHpMul: template.bossHpMul,
      bossAtkMul: template.bossAtkMul,
      bossScaleMul: template.bossScaleMul,
      enemyHpMul: template.enemyHpMul,
      enemyAtkMul: template.enemyAtkMul,
      enemySpdMul: template.enemySpdMul || 1.2,
      waveCount: abWaveCount,
      bossWaveIdx: abWaveCount - 1,
      extraPerWave: 0,
      isAbyss: true,
      abyssDropBonus: 3   /* 秘境掉率加成：传说/史诗概率大增 */
    };
  }

  // ★ DNF式数值递增：HP每关+5%，ATK每关+4%（平滑的难度曲线，降低整体难度）
  const chapter = Math.floor(levelIdx / TPL_N); // 每 TPL_N 关一个轮回
  const hpMul = Math.pow(1.05, levelIdx);
  const atkMul = Math.pow(1.04, levelIdx);
  const spdMul = Math.min(Math.pow(1.015, levelIdx), 1.3);
  /* ★★v118 主线Boss血量按「关卡序号」平滑递增，不再被基础怪血主导。
     旧公式 base.hp×bossHpMul 因寨主(4万)/苍狼(4千)基础血差10倍而倒挂(第2关37万>第3关3.5万)。
     v117 曲线：第1关2万起，每关×1.26，到终章407万——反馈「图太难刷」，整条压低。
     v118 曲线：第1关2万起，每关×1.233588，到终章第24关精确250万；轮回再按章节叠一点成长。
     秘境(isAbyss)走独立配置，不用这条曲线，本次调整不涉及秘境。 */
  const bossTargetHp = Math.round(20000 * Math.pow(1.233588, levelIdx) * (1 + chapter * 0.15) / 1000) * 1000;

  // 章节名称前缀（注意：chapter=0 时前缀就是空串，不能用 || 兜底，否则第 1 关会显示"轮回·"）
  const chapterNames = ['', '轮回·', '秘境·', '炼狱·', '混沌·', '无尽·'];
  const prefix = chapterNames[Math.min(chapter, chapterNames.length - 1)] ?? '轮回·';

  /* ★ BOSS 轮换：轮回后从 bossPool 里换一位领主，让每个特色角色都有登场机会 */
  const pool = template.bossPool || [template.boss];
  const bossKey = pool[chapter % pool.length];
  const bossLabel = (bossKey === template.boss)
    ? template.bossName
    : (ENEMY_TYPES[bossKey] ? ENEMY_TYPES[bossKey].name.replace(/^(怪物|魔兽|妖怪|神兽|阴兵|天神|鬼魂)·/, '') : template.bossName);

  /* ★ v78 房间计划：普通关 4~6 间，含巡守/精英/限时/宝库/密室/领主六类房间。
     轮回不再单纯加波数，而是把已有房间类型重新排布 + 小幅加怪，避免「越轮回越无聊」。 */
  const rooms = buildRoomPlan(template, levelIdx, chapter, false);
  const waveCount = rooms.length;

  /* ★ 每波额外怪数：随关卡与轮回递增（收紧上限，防止后期挤成一坨） */
  const extraPerWave = Math.min(6, Math.floor(levelIdx / 6) + chapter);

  return {
    name: '第' + (levelIdx+1) + '关·' + prefix + template.name,
    desc: template.desc + (chapter > 0 ? '（第' + (chapter+1) + '轮回）' : ''),
    theme: template.theme,
    region: regionOfLevel(levelIdx),
    rooms: rooms,
    roomCount: waveCount,
    roomPlan: rooms,
    waves: rooms.map(function(r){ return r.enemies.slice(); }),
    bossWaveIdx: waveCount - 1,
    boss: bossKey,
    bossName: bossLabel + (chapter > 0 ? ' +' + chapter : ''),
    bossHpMul: template.bossHpMul * (1 + chapter * 0.15),
    bossTargetHp: bossTargetHp,   /* ★v117 主线Boss目标血量(按关卡递增)，优先于base.hp×bossHpMul */
    bossAtkMul: template.bossAtkMul * (1 + chapter * 0.1),
    bossScaleMul: template.bossScaleMul,
    enemyHpMul: hpMul,
    enemyAtkMul: atkMul,
    enemySpdMul: spdMul,
    waveCount: waveCount,
    bossWaveIdx: waveCount - 1,
    extraPerWave: extraPerWave,
    isAbyss: false,
    abyssDropBonus: 0,
    minLevel: template.minLevel || 1
  };
}

const ENEMY_POOLS = {
  early:['bandit','wolf','bat','scorpion','assassin'],
  mid:['brute','bear','snake','spider','fox','ghost','skeleton'],
  late:['tiger','eagle','demon_soldier','tree_demon','dragon'],
  boss_pool:['phoenix','qilin','demon_mage','thunder_god','fire_god','dark_lord']
};
/* 练习模式（本地双人PK，1级平衡）职业属性。
   ★ atkMul 字段为历史预留、当前未启用：实际伤害走 WEAPONS[].atkMul 与技能预算池。
     保留仅为数据完整，勿在伤害公式里直接引用它。 */
const PVP_BALANCE = {
  sword:{hp:10930,mp:228,atk:30,spd:340,atkMul:0.42,crit:10,dodge:7,int:0,mpRegen:1.0,desc:'攻守兼备·均衡'},
  blade:{hp:10550,mp:245,atk:34,spd:300,atkMul:0.85,crit:18,dodge:6,int:0,mpRegen:1.0,desc:'重击高伤·高暴'},
  spear:{hp:10640,mp:239,atk:33,spd:320,atkMul:1.13,crit:12,dodge:8,int:0,mpRegen:1.0,desc:'长距控制·均衡'},
  fist:{hp:11320,mp:240,atk:26,spd:395,atkMul:1.40,crit:15,dodge:16,int:0,mpRegen:1.15,desc:'迅捷连击·高回避'},
  herb:{hp:10360,mp:220,atk:28,spd:330,atkMul:0.98,crit:6,dodge:5,int:40,mpRegen:1.5,desc:'毒愈双修·回蓝快'},
  axe:{hp:11700,mp:225,atk:40,spd:270,atkMul:1.42,crit:9,dodge:2,int:0,mpRegen:0.9,desc:'一斧撼岳·高血低回避'},
  talisman:{hp:10260,mp:230,atk:32,spd:335,atkMul:1.02,crit:8,dodge:4,int:60,mpRegen:1.7,desc:'符雷控场·高智'},
  cauldron:{hp:10830,mp:241,atk:35,spd:300,atkMul:1.18,crit:10,dodge:3,int:45,mpRegen:1.4,desc:'炉火焚天·法坦'},
  zither:{hp:10360,mp:225,atk:31,spd:330,atkMul:1.05,crit:7,dodge:5,int:60,mpRegen:1.7,desc:'音波控场·高智'},
  shadow:{hp:9970,mp:232,atk:38,spd:380,atkMul:1.30,crit:30,dodge:22,int:0,mpRegen:1.0,desc:'暴击连影·高暴高回避'},
  beast:{hp:11130,mp:236,atk:34,spd:305,atkMul:1.20,crit:11,dodge:4,int:20,mpRegen:1.25,desc:'召唤压制·高血'},
  frost:{hp:10360,mp:230,atk:32,spd:320,atkMul:1.08,crit:8,dodge:4,int:65,mpRegen:1.8,desc:'冰封迟滞·高智回蓝'},
  archer:{hp:10640,mp:225,atk:34,spd:330,atkMul:1.05,crit:22,dodge:10,int:10,mpRegen:1.15,desc:'精准爆发·高暴'},
  monkey:{hp:11510,mp:242,atk:37,spd:360,atkMul:1.25,crit:12,dodge:8,int:0,mpRegen:1.0,desc:'灵动棍法·高血灵活'},
  strategist:{hp:10550,mp:245,atk:33,spd:320,atkMul:1.00,crit:6,dodge:4,int:70,mpRegen:1.8,desc:'阵法控场·最高智'},
  painter:{hp:10550,mp:240,atk:34,spd:325,atkMul:1.03,crit:10,dodge:6,int:55,mpRegen:1.5,desc:'水墨幻术·高智'},
  poet:{hp:10930,mp:242,atk:35,spd:340,atkMul:1.22,crit:18,dodge:8,int:25,mpRegen:1.25,desc:'墨气纵横·均衡偏暴'},
  serpent:{hp:10830,mp:240,atk:32,spd:325,atkMul:0.98,crit:8,dodge:6,int:62,mpRegen:1.8,desc:'水系控疗·高智回蓝快'},
  /* ★★ v87 新增6职业 PK 平衡（2+6爆发后仍剩约20%血） */
  /* ★v95 引爆0蓝耗；2-6技能总耗218与其他职业六招对齐，MP230/回蓝1.0使放完一轮后需等待回复 */
  bomber:{hp:10490,mp:230,atk:34,spd:330,atkMul:1.12,crit:11,dodge:7,int:15,mpRegen:1.0,desc:'机关爆破·远程物理·引爆免蓝'},
  wind:{hp:10160,mp:250,atk:31,spd:385,atkMul:1.02,crit:10,dodge:17,int:45,mpRegen:1.5,desc:'扶摇机动·高回避'},
  earth:{hp:11590,mp:225,atk:33,spd:270,atkMul:1.06,crit:5,dodge:2,int:40,mpRegen:1.15,desc:'厚土岩甲·高血法坦'},
  jiangshi:{hp:11480,mp:210,atk:35,spd:280,atkMul:1.15,crit:8,dodge:3,int:10,mpRegen:1.0,desc:'尸王吸血·持久血坦'},
  ghost:{hp:10330,mp:255,atk:32,spd:320,atkMul:1.02,crit:9,dodge:6,int:65,mpRegen:1.7,desc:'森罗控场·高智'},
  demon:{hp:10820,mp:230,atk:36,spd:320,atkMul:1.20,crit:16,dodge:7,int:15,mpRegen:1.15,desc:'妖相爆发·高暴'},
  /* ★★ v135 新增9职业 PK 平衡（沿用统一血量量级，按定位分配攻速/智力/暴击） */
  judge:{hp:10450,mp:250,atk:32,spd:330,atkMul:1.05,crit:9,dodge:5,int:58,mpRegen:1.6,desc:'生死契约·高智控场'},
  chess:{hp:10550,mp:252,atk:31,spd:325,atkMul:1.03,crit:7,dodge:5,int:60,mpRegen:1.7,desc:'棋盘布阵·高智控场'},
  mirror:{hp:10280,mp:248,atk:31,spd:335,atkMul:1.04,crit:9,dodge:6,int:62,mpRegen:1.7,desc:'镜界反制·高智'},
  forge:{hp:11350,mp:225,atk:37,spd:290,atkMul:1.14,crit:8,dodge:3,int:0,mpRegen:1.0,desc:'熔火锻造·高攻高血'},
  ball:{hp:10700,mp:235,atk:34,spd:360,atkMul:1.08,crit:14,dodge:12,int:0,mpRegen:1.1,desc:'弹跳连击·高机动'},
  wealth:{hp:10850,mp:240,atk:33,spd:315,atkMul:1.05,crit:11,dodge:5,int:50,mpRegen:1.5,desc:'招财散财·高智回蓝'},
  devour:{hp:11280,mp:220,atk:36,spd:305,atkMul:1.13,crit:8,dodge:4,int:10,mpRegen:1.0,desc:'吞噬成长·高攻高血'},
  spin:{hp:10620,mp:238,atk:34,spd:350,atkMul:1.09,crit:13,dodge:11,int:0,mpRegen:1.1,desc:'旋力风暴·高机动'},
  mole:{hp:11500,mp:218,atk:38,spd:285,atkMul:1.15,crit:7,dodge:2,int:0,mpRegen:0.95,desc:'钻地重锤·高攻高血低回避'},
  dice:{hp:10600,mp:248,atk:32,spd:325,atkMul:1.00,crit:8,dodge:5,int:50,mpRegen:0.8,desc:'摇骰定命·概率裁决·远程'},
  hoops:{hp:10800,mp:0,atk:33,spd:320,atkMul:1.05,crit:8,dodge:5,int:40,mpRegen:0,desc:'球场裁决·投篮爆发·控制'}
};
/* ★★ v127 练习模式额外血量：在 PVP_BALANCE 基础上统一 +6000。
   只改变 makePvpPlayer / makePvpPlayerWithChar 创建出的对战实例，不改 PVP_BALANCE 表本身，
   也不改单人冒险、秘境、Boss 血量。 */
const PVP_EXTRA_HP = 6000;
/* ★★ PK 技能伤害预算（v127）
   每招基础额度 = 目标最大生命 × 对应比例；伤害顺序仍是 1<2<3<4<5<6。
   v127 把基础池收紧为 3.5+5+6.5+8+10.5+21 = 54.5%，保留6技能峰值。
   2技能之后，下一招按“该招基础额度 × 50%”追加，不再使用旧的固定4%/14%。
   最坏情况为 2→6：54.5% + 21%×50% = 65%，完整六招后至少剩35%。 */
const PVP_SKILL_FRAC = [0.035, 0.050, 0.065, 0.080, 0.105, 0.210];
const PVP_NEXT_SKILL_BOOST = 0.500;
const PVP_MIN_LEFT_FRAC = 0.350;
/* 兼容旧验证脚本；v127 起实际伤害计算不再读取下面两个常量。 */
const PVP_LINK_BUFF = 0.040;
/* ★★ v123b 技能演出锁：每招特效时长（毫秒，取该技能最大 skAt 延迟），
   演出未结束不允许放下一招，避免粒子叠加满天飞。6技能演出最长，允许到3.2秒。
   skillCastLockMs() 统一加尾部缓冲并做上下限夹取。 */
const SKILL_CAST_DUR = {
  sword:[200,150,0,0,720,300], blade:[190,0,0,0,700,900],
  spear:[780,0,0,500,320,760], fist:[0,100,720,0,880,1950],
  herb:[270,470,1000,300,0,900], axe:[540,60,60,660,70,1000],
  talisman:[200,900,1300,620,1300,1750], cauldron:[180,560,420,620,900,800],
  zither:[620,1620,260,480,0,2900], shadow:[110,0,250,110,1940,980],
  beast:[420,1800,480,560,1120,2680], frost:[0,0,430,0,1900,2440],
  archer:[180,200,0,760,200,0], monkey:[200,700,0,0,0,0],
  strategist:[180,0,0,760,0,0], painter:[190,0,0,780,0,0],
  poet:[200,0,0,650,0,0], serpent:[340,0,0,0,0,0],
  bomber:[200,580,560,620,210,900], wind:[520,0,0,0,0,0],
  earth:[300,260,0,320,0,0], jiangshi:[240,0,300,0,0,0],
  ghost:[560,0,0,0,0,0], demon:[240,280,320,0,0,0],
  /* ★★ v135 新增9职业演出锁 */
  judge:[340,340,430,430,820,1140], chess:[340,340,430,430,820,1140],
  mirror:[340,340,430,430,820,1140], forge:[340,340,430,430,820,1140],
  ball:[340,340,430,430,820,1140], wealth:[340,340,430,430,820,1140],
  devour:[340,340,430,430,820,1140], spin:[340,340,430,430,820,1140],
  mole:[340,340,430,430,820,1140],
  dice:[2000,2000,2000,2000,2000,2000],
  hoops:[800,800,1000,1500,1200,1200]
};
function skillCastLockMs(wid, idx){
  const base = (typeof SKILL_CAST_DUR !== 'undefined' && SKILL_CAST_DUR[wid] && SKILL_CAST_DUR[wid][idx]) || 0;
  const raw = base + 200;                       /* 特效尾部缓冲 */
  const hi = (idx === 5 || wid === 'dice') ? 3200 : 2000;  /* 大招上限3.2s，普通招上限2s；骰子六招均需覆盖2秒摇骰演出 */
  return Math.max(450, Math.min(hi, raw));
}
/* ★★ v128 持续伤害补偿：流血/灼烧/蚀魂等状态会在技能预算外继续扣血。
   这里按各角色状态持续时间与结算比例预先从技能预算扣除，避免常规一轮技能后剩余血量明显偏低。
   丹道师的常驻丹火属于用户指定的“越打越强”例外，只能补偿前段战斗，不能锁定全程35%。 */
const PVP_DOT_BUDGET_COMP = {
  blade:0.015, herb:0.015, cauldron:0.048, talisman:0.003,
  beast:0.004, jiangshi:0.010, ghost:0.010, demon:0.015
};
/* 兼容旧验证脚本；v127 起2技能接6技能不再固定吃14%，而是吃6技能基础额度的50%。 */
const PVP_ULTI_BURST = 0.140;
/* ★★ v83 练习模式大招CD固定1分钟；单人冒险仍用 WEAPONS[].skills[5].cd。 */
const PVP_ULTI_CD = 60;

