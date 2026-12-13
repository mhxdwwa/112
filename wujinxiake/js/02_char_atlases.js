/* ===== 角色精灵表 =====
   剑士/剑客/枪士/格斗家：6x6 旧版图集（assets/<职业>/<职业>_atlas.webp）
   撼山者/符咒师/丹道师：8x8 旧版图集（assets/chars/*_atlas.webp）
   炼药师：8x8 新版图集（assets/chars/herb_atlas.webp）
*/
const CHAR_ATLASES = {
  sword: { url:'assets/swordsman/swordsman_atlas.webp?v=3', ready:false, img:new Image(),  /* 剑士（32帧动作版：待机4/跑步8/劈斩8/御剑技能8/跳跃4） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:208.0, bodyWorld:110,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  blade: { url:'assets/blade/blade_atlas.webp', ready:false, img:new Image(),  /* 剑客 */
    cellW:382, cellH:414, cols:6, rows:6,
    feetX:159, groundY:328, bodyH:230.0, bodyWorld:106,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18]}, atk3:{frames:[19,20,21]}, skill:{frames:[22,23,24]}, jump:{frames:[25,26]}, dodge:{frames:[27,28]}, hurt:{frames:[29]}, death:{frames:[30,31]}, victory:{frames:[32]} } },
  spear: { url:'assets/spear/spear_atlas.webp', ready:false, img:new Image(),  /* 枪士 */
    cellW:441, cellH:414, cols:6, rows:6,
    feetX:186, groundY:328, bodyH:230.0, bodyWorld:120,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[20,21,22,23]}, skill:{frames:[24,25,26]}, jump:{frames:[27,28]}, dodge:{frames:[29,30]}, hurt:{frames:[31]}, death:{frames:[32,33]}, victory:{frames:[34]} } },
  fist: { url:'assets/fist/fist_atlas.webp', ready:false, img:new Image(),  /* 格斗家 */
    cellW:365, cellH:414, cols:6, rows:6,
    feetX:149, groundY:328, bodyH:230.0, bodyWorld:100,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[20,21,22,23]}, skill:{frames:[24,25,26,27]}, jump:{frames:[28,29]}, dodge:{frames:[30,31]}, hurt:{frames:[32]}, death:{frames:[33,34]}, victory:{frames:[35]} } },
  herb: { url:'assets/chars/herb_atlas.webp?v=6', ready:false, img:new Image(),  /* 炼药师（32帧动作版：待机4/走路8/攻击8/技能8/跳跃4） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:201.0, bodyWorld:112,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  axe: { url:'assets/chars/mountaineer_atlas.webp?v=2', ready:false, img:new Image(),  /* 撼山者（32帧动作版：待机4/跑步8/攻击8/技能8/跳跃4，朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:124,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  talisman: { url:'assets/chars/talismanist_atlas.webp?v=2', ready:false, img:new Image(),  /* 符咒师（32帧动作版：待机4/跑步8/甩符8/施法8/跳跃4，朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:183.0, bodyWorld:110,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  cauldron: { url:'assets/chars/danmaster_atlas.webp?v=2', ready:false, img:new Image(),  /* 丹道师（32帧动作版：待机4/跑步8/推鼎8/施法8/跳跃4，朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:186.0, bodyWorld:116,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  zither: { url:'assets/chars/zither_atlas.webp?v=1', ready:false, img:new Image(),  /* 琴师（32帧动作版：待机4/跑步8/拨弦8/施法8/跳跃4，朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:112,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  shadow: { url:'assets/chars/shadow_atlas.webp?v=1', ready:false, img:new Image(),  /* 影刃（32帧动作版：待机4/疾跑8/双匕8/影杀8/跳跃4，朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:108,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  beast: { url:'assets/chars/beast_atlas.webp?v=2', ready:false, img:new Image(),  /* 驭兽师（32帧动作版：待机4/跑步8/挥铃8/唤兽8/跳跃4，朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:199.0, bodyWorld:116,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  frost: { url:'assets/chars/frost_atlas.webp?v=1', ready:false, img:new Image(),  /* 玄冰使（32帧动作版：待机4/跑步8/掷冰锥8/施法8/跳跃4，朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:108,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } }
,
  archer: { url:'assets/chars/archer_atlas.webp?v=1', ready:false, img:new Image(),  /* 神弓手（32帧动作版，朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:116,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  monkey: { url:'assets/chars/monkey_atlas.webp?v=3', ready:false, img:new Image(),  /* 伏魔僧（32帧侧身动作版，朝右，v54 重做站立） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:120,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  strategist: { url:'assets/chars/strategist_atlas.webp?v=1', ready:false, img:new Image(),  /* 卧龙（32帧动作版，朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:108,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  painter: { url:'assets/chars/painter_atlas.webp?v=1', ready:false, img:new Image(),  /* 丹青客（32帧动作版，朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:108,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  poet: { url:'assets/chars/poet_atlas.webp?v=5', ready:false, img:new Image(),  /* ★v65 诗剑仙模型完全重做：全部姿势在生图时即为【严格朝右侧身】，图集原生朝右，与剑士基准一致；去掉 faceLeft，facing=1 直接朝右，无需任何翻转。彻底解决反复的方向问题。 */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:110,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  serpent: { url:'assets/chars/serpent_atlas.webp?v=1', ready:false, img:new Image(),  /* 水灵仙（32帧动作版，朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:110,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  bomber: { url:'assets/chars/bomber_atlas.webp?v=1', ready:false, img:new Image(),  /* 炸弹专家（32帧动作版：待机4/跑步用idle填充/投掷8/散弹8/技能8/跳跃4，严格朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:116,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  wind: { url:'assets/chars/wind_atlas.webp?v=1', ready:false, img:new Image(),  /* 御风客（32帧动作版：待机4/跑步用idle填充/挥扇8/旋涡8/技能8/跳跃4，青白羽扇，严格朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:112,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  earth: { url:'assets/chars/earth_atlas.webp?v=1', ready:false, img:new Image(),  /* 息壤（32帧动作版：待机4/跑步用idle填充/岩拳8/推印8/技能8/跳跃4，赭黄石甲法坦，严格朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:124,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  jiangshi: { url:'assets/chars/jiangshi_atlas.webp?v=1', ready:false, img:new Image(),  /* 将臣（32帧动作版：待机4/跑步用idle填充/血爪8/血击8/技能8/跳跃4，暗红僵尸王，严格朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:116,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  ghost: { url:'assets/chars/ghost_atlas.webp?v=1', ready:false, img:new Image(),  /* 鬼王（32帧动作版：待机4/跑步用idle填充/鬼杖8/魂击8/技能8/跳跃4，幽绿冥系，严格朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:112,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  demon: { url:'assets/chars/demon_atlas.webp?v=1', ready:false, img:new Image(),  /* 妖圣（32帧动作版：待机4/跑步用idle填充/骨刃8/双刺8/技能8/跳跃4，妖紫兽系，严格朝右） */
    cellW:256, cellH:256, cols:8, rows:8,
    feetX:128, groundY:244, bodyH:200.0, bodyWorld:120,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  /* ★★ v135 新增9职业（占位模型图：32帧，待机4/跑步8/攻击8/技能8/跳跃4，严格朝右，待用户替换正式帧动画） */
  judge: { url:'assets/chars/judge_atlas.webp?v=2', ready:false, img:new Image(),
    cellW:256, cellH:256, cols:8, rows:8, feetX:128, groundY:244, bodyH:200.0, bodyWorld:112,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  chess: { url:'assets/chars/chess_atlas.webp?v=3', ready:false, img:new Image(),
    cellW:256, cellH:256, cols:8, rows:8, feetX:128, groundY:244, bodyH:200.0, bodyWorld:110,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  mirror: { url:'assets/chars/mirror_atlas.webp?v=3', ready:false, img:new Image(),
    cellW:256, cellH:256, cols:8, rows:8, feetX:128, groundY:244, bodyH:200.0, bodyWorld:110,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  forge: { url:'assets/chars/forge_atlas.webp?v=2', ready:false, img:new Image(),
    cellW:256, cellH:256, cols:8, rows:8, feetX:128, groundY:244, bodyH:200.0, bodyWorld:116,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  ball: { url:'assets/chars/ball_atlas.webp?v=2', ready:false, img:new Image(),
    cellW:256, cellH:256, cols:8, rows:8, feetX:128, groundY:244, bodyH:200.0, bodyWorld:106,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  wealth: { url:'assets/chars/wealth_atlas.webp?v=2', ready:false, img:new Image(),
    cellW:256, cellH:256, cols:8, rows:8, feetX:128, groundY:244, bodyH:200.0, bodyWorld:112,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  devour: { url:'assets/chars/devour_atlas.webp?v=2', ready:false, img:new Image(),
    cellW:256, cellH:256, cols:8, rows:8, feetX:128, groundY:244, bodyH:200.0, bodyWorld:118,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  spin: { url:'assets/chars/spin_atlas.webp?v=3', ready:false, img:new Image(),
    cellW:256, cellH:256, cols:8, rows:8, feetX:128, groundY:244, bodyH:200.0, bodyWorld:110,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  mole: { url:'assets/chars/mole_atlas.webp?v=3', ready:false, img:new Image(),
    cellW:256, cellH:256, cols:8, rows:8, feetX:128, groundY:244, bodyH:200.0, bodyWorld:118,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  dice: { url:'assets/chars/dice_atlas.webp?v=1', ready:false, img:new Image(),
    cellW:256, cellH:256, cols:8, rows:8, feetX:128, groundY:244, bodyH:200.0, bodyWorld:110,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } },
  hoops: { url:'assets/chars/hoops_atlas.webp?v=2', prevVer:5, ready:false, img:new Image(),
    cellW:256, cellH:256, cols:8, rows:8, feetX:128, groundY:244, bodyH:200.0, bodyWorld:112,
    anims:{ idle:{frames:[0,1,2,3]}, run:{frames:[4,5,6,7,8,9,10,11]}, atk1:{frames:[12,13,14,15]}, atk2:{frames:[16,17,18,19]}, atk3:{frames:[16,17,18,19]}, skill:{frames:[20,21,22,23,24,25,26,27]}, jump:{frames:[28,29,30,31]}, dodge:{frames:[28,29,30]}, hurt:{frames:[31]}, death:{frames:[30,31]}, victory:{frames:[0]} } }
};
/* ===== 图集加载策略（首屏提速）=====
   以前：开局同时请求 8 张 2048×2048 图集（合计约 5.9MB），选人界面要等很久才出人。
   现在：① 先加载 256px 的 idle 预览图（8 张合计约 80KB），标题/选人界面立即出人；
         ② 完整图集改为「空闲时逐张补齐」，不再和首屏抢带宽；
         ③ 真正要用到某职业时（进战斗）调用 ensureCharAtlas 立即优先加载。 */
const __charAtlasQueue = [];
for(const key in CHAR_ATLASES){
  const at = CHAR_ATLASES[key];
  at._started = false;
  /* 预览图 = 图集第 0 帧的缩小版，坐标比例与图集一致，可直接套用同一套绘制参数 */
  at.prevImg = new Image();
  at.prevReady = false;
  at.prevImg.onload = ()=>{ at.prevReady = true; };
  at.prevImg.onerror = ()=>{ at.prevReady = false; };
  at.prevImg.src = 'assets/previews/' + key + '.webp?v=' + (at.prevVer || 4);
  at.prevK = 256 / at.cellH;
  at.prevAt = {
    ready:true, img:at.prevImg, cols:1, rows:1,
    cellW: at.cellW * at.prevK, cellH: at.cellH * at.prevK,
    feetX: at.feetX * at.prevK, groundY: at.groundY * at.prevK,
    bodyH: at.bodyH * at.prevK, bodyWorld: at.bodyWorld,
    faceLeft: !!at.faceLeft,
    anims:{ idle:{frames:[0]}, run:{frames:[0]}, atk1:{frames:[0]}, atk2:{frames:[0]},
            atk3:{frames:[0]}, skill:{frames:[0]}, jump:{frames:[0]}, dodge:{frames:[0]},
            hurt:{frames:[0]}, death:{frames:[0]}, victory:{frames:[0]} }
  };
  __charAtlasQueue.push(key);
}
/* 绘制时取可用图源：完整图集优先，未就绪则退回预览图 */
function charAtlasDrawable(at){
  if(!at) return null;
  if(at.ready && at.img && at.img.naturalWidth) return at;
  if(at.prevReady && at.prevImg && at.prevImg.naturalWidth) return at.prevAt;
  return null;
}
/* 立即加载某职业完整图集（进入战斗时调用，避免角色迟迟不出） */
function ensureCharAtlas(key){
  const at = CHAR_ATLASES[key];
  if(!at || at._started) return;
  at._started = true;
  at.img.onload = ()=>{ at.ready = true; };
  at.img.onerror = ()=>{ at.ready = false; };
  at.img.src = at.url;
}
/* 空闲时逐张补齐完整图集（单张串行，避免抢占首屏带宽与解码） */
let __atlasTimer = null;
function __pumpCharAtlasQueue(){
  const key = __charAtlasQueue.shift();
  if(!key){ __atlasTimer = null; return; }
  const at = CHAR_ATLASES[key];
  const next = ()=>{ __atlasTimer = setTimeout(__pumpCharAtlasQueue, 60); };
  if(at._started){ next(); return; }
  at._started = true;
  at.img.onload = ()=>{ at.ready = true; next(); };
  at.img.onerror = ()=>{ at.ready = false; next(); };
  at.img.src = at.url;
}
function startCharAtlasQueue(){
  if(__atlasTimer) return;
  __atlasTimer = setTimeout(__pumpCharAtlasQueue, 200);
}
if(document.readyState === 'complete') startCharAtlasQueue();
else window.addEventListener('load', startCharAtlasQueue, { once:true });
/* ★ 精灵朝向纠偏：部分烘焙表画出来是朝左的，faceLeft:true 会按 facing 反向翻转。
   可用 ?faceLeft=herb,axe 或 ?faceRight=axe 临时覆盖验证（正常游玩不受影响）。 */
(function(){
  let q = null;
  try{ q = new URLSearchParams(location.search); }catch(e){ return; }
  const setTo = function(param, val){
    const raw = q.get(param);
    if(!raw) return;
    for(const id of raw.split(',')){
      const at = CHAR_ATLASES[id.trim()];
      if(at) at.faceLeft = val;
    }
  };
  setTo('faceLeft', true);
  setTo('faceRight', false);
})();
