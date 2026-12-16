/* v164 交互修正兼容层
   1. 城镇按 Q 打开任务栏，不再触发血瓶。
   2. 药水快捷键只在普通刷图（gameState === 'playing' 且非练习模式）消费。
   3. 练习模式移除底部 P1/P2 信息条，上方血蓝条继续保留，露出更多画面。 */
(function(){
  'use strict';

  var inputBase = (typeof handleInput === 'function') ? handleInput : null;
  if(inputBase){
    window.handleInput = function(){
      var kb = null;
      try{ kb = (typeof kbProfile === 'function') ? kbProfile(1) : null; }catch(e){ kb = null; }

      /* 城镇的 Q 明确改为任务栏入口；这里先消费，避免落到后续药水分支。 */
      if(typeof gameState !== 'undefined' && gameState === 'town' && pressed && pressed['KeyQ']){
        delete pressed['KeyQ'];
        questReturnState = 'town';
        gameState = 'questMenu';
        return;
      }

      /* 非刷图状态（城镇、菜单、练习模式等）不再消费药水键。 */
      var potionAllowed = (typeof gameState !== 'undefined' && gameState === 'playing') &&
                          !(typeof G !== 'undefined' && G && G.isPvp);
      if(!potionAllowed && kb && pressed){
        if(kb.potionHp) delete pressed[kb.potionHp];
        if(kb.potionMp) delete pressed[kb.potionMp];
      }

      return inputBase.apply(this, arguments);
    };
  }

  /* 双保险：即使其它入口直接调用喝药函数，也要遵守同一状态限制。 */
  var drinkBase = (typeof drinkPotion === 'function') ? drinkPotion : null;
  if(drinkBase){
    window.drinkPotion = function(){
      var allowed = (typeof gameState !== 'undefined' && gameState === 'playing') &&
                    !(typeof G !== 'undefined' && G && G.isPvp);
      if(!allowed) return;
      return drinkBase.apply(this, arguments);
    };
  }

  /* 练习模式顶部已经有双血蓝条，底部 P1/P2 信息与三枚小技能重复遮挡画面。 */
  var bottomBase = (typeof drawBottomUI === 'function') ? drawBottomUI : null;
  if(bottomBase){
    window.drawBottomUI = function(){
      if(typeof gameState !== 'undefined' && typeof G !== 'undefined' && G && G.isPvp &&
         (gameState === 'playing' || gameState === 'paused' || gameState === 'stageClear')) return;
      return bottomBase.apply(this, arguments);
    };
  }
})();
