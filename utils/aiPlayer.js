// aiPlayer.js
// 9人桌AI决策 - 基于GTO策略的混合频率采样
// 复用 gtoEngine.getStrategy：把对局状态映射为 scene 对象，按概率采样动作

var pokerModels = require('./pokerModels');
var gtoEngine = require('./gtoEngine');
var matchEngine = require('./matchEngine');
var aiStyles = require('./aiStyles');

// 构造 gtoEngine 所需的 scene 对象
function buildScene(match, seat) {
  var p = match.players[seat];
  var toCall = match.currentBet - p.currentBet;
  var posObj = matchEngine.mapToGtoPosition(p.position);
  var raiseLevel = match.raiseLevel || 0;

  // facingBet 约定（与 sceneGenerator 一致）：
  //  - 翻前：仅当有人加注且当前注 > 玩家投入时才算"面对下注"（盲注底注不算）
  //  - 翻后：toCall > 0 即视为面对下注
  var myCommit = (p.position === 'SB' ? matchEngine.SB_AMOUNT : (p.position === 'BB' ? matchEngine.BB_AMOUNT : 0));
  var facingBet;
  if (match.phase === 'preflop') {
    facingBet = raiseLevel > 0 && match.currentBet > myCommit + 0.01;
  } else {
    facingBet = toCall > 0;
  }

  // 翻后底池：当前底池
  var potSize = match.pot;

  return {
    playerHand: p.hand,
    communityCards: match.communityCards,
    playerPosition: posObj,
    phase: pokerModels.GamePhase.fromString(match.phase) || pokerModels.GamePhase.PREFLOP,
    facingBet: facingBet,
    potSize: potSize,
    betToCall: toCall,
    raiseLevel: raiseLevel,
    opponentAction: null,
    scenarioType: null
  };
}

// 按概率采样动作
function sampleStrategy(strategies) {
  if (!strategies || strategies.length === 0) {
    return { move: 'fold', freq: 1, ev: 0 };
  }
  var r = Math.random();
  var acc = 0;
  for (var i = 0; i < strategies.length; i++) {
    acc += strategies[i].freq;
    if (r <= acc) return strategies[i];
  }
  return strategies[strategies.length - 1];
}

// GTO move -> matchEngine 动作（带下注尺度）
// style.size 为下注尺度系数：浪型偏大、紧弱/松弱偏小
function moveToAction(move, match, seat, scene, style) {
  var sizeMult = (style && style.size) || 1;
  var p = match.players[seat];
  var toCall = match.currentBet - p.currentBet;
  var valid = matchEngine.getValidActions(match, seat);
  var canRaise = false, raiseMin = 0, raiseMax = 0, canBet = false, betMin = 0, betMax = 0;
  for (var i = 0; i < valid.length; i++) {
    var v = valid[i];
    if (v.type === 'raise') { canRaise = true; raiseMin = v.minTo; raiseMax = v.maxTo; }
    if (v.type === 'bet') { canBet = true; betMin = v.minTo; betMax = v.maxTo; }
  }
  var pot = match.pot;

  function clampBetTo(target) {
    // target = 想达到的下注额度（相对于本轮 currentBet），按风格尺度缩放
    // 下注/加注后的总注 = match.currentBet + target
    var desiredTo = match.currentBet + target * sizeMult;
    if (canRaise) {
      desiredTo = Math.min(Math.max(desiredTo, raiseMin), raiseMax);
      return { type: 'raise', amount: desiredTo };
    }
    if (canBet) {
      desiredTo = Math.min(Math.max(desiredTo, betMin), betMax);
      return { type: 'bet', amount: desiredTo };
    }
    // 无法下注/加注则退化为跟注或过牌
    if (toCall > 0) return { type: 'call' };
    return { type: 'check' };
  }

  switch (move) {
    case 'fold':
      if (toCall > 0) return { type: 'fold' };
      return { type: 'check' }; // 无人下注不可弃牌
    case 'check':
      if (toCall === 0) return { type: 'check' };
      return { type: 'call' };
    case 'limp':
      // 翻前溜入：补齐到BB
      if (toCall > 0) return { type: 'call' };
      return { type: 'check' };
    case 'call':
      if (toCall > 0) return { type: 'call' };
      return { type: 'check' };
    case 'bet33': return clampBetTo(pot * 0.33);
    case 'bet50': return clampBetTo(pot * 0.5);
    case 'bet75': return clampBetTo(pot * 0.75);
    case 'bet100': return clampBetTo(pot * 1.0);
    case 'raise':
    case 'raise20':
    case 'raise25':
      // 翻前常规开牌：2.5x-3x BB；翻后按底池加注
      if (match.phase === 'preflop') {
        var openTo = match.currentBet > matchEngine.BB_AMOUNT ? match.currentBet * 3 : matchEngine.BB_AMOUNT * 3;
        return clampBetTo(openTo - match.currentBet);
      }
      return clampBetTo(pot * 0.66);
    case '3bet':
      if (match.phase === 'preflop') {
        return clampBetTo(match.currentBet * 3 - match.currentBet);
      }
      return clampBetTo(pot * 0.75);
    case '4bet':
      if (match.phase === 'preflop') {
        return clampBetTo(match.currentBet * 2.5 - match.currentBet);
      }
      return clampBetTo(pot * 1.0);
    case '5bet':
    case 'all_in':
      return { type: 'all_in' };
    default:
      if (toCall > 0) return { type: 'call' };
      return { type: 'check' };
  }
}

// 主入口：AI选择动作
// 每位 AI 座位带 aiStyle（紧凶/松凶/紧弱/松弱/浪型/岩石），
// 风格不改 GTO 求解，只在 GTO 混合策略上做频率偏置，因此动作始终合法。
function chooseAction(match, seat) {
  var p = match.players[seat];
  if (!p || p.folded || p.allIn) return null;

  var style = aiStyles.get(p.aiStyle);
  var scene = buildScene(match, seat);
  var toCallAmt = match.currentBet - p.currentBet;

  // 翻前范围过滤：不同人格"松紧"差异的主要来源
  // （仅在面对真实加注时判断，盲注底注不算）
  var facingRaise = match.phase === 'preflop' && toCallAmt > matchEngine.BB_AMOUNT && scene.raiseLevel >= 1;
  if (facingRaise) {
    var inRange = false;
    try {
      var scenario = scene.raiseLevel >= 3 ? 'vs_4bet' : (scene.raiseLevel === 2 ? 'vs_3bet' : 'open');
      if (p.position === 'BB') scenario = 'bb_defense';
      inRange = gtoEngine.isHandInRange(p.hand, scene.playerPosition, scenario);
    } catch (e) { inRange = true; }
    if (!inRange && Math.random() < style.offRangeFold) {
      return { type: 'fold' };
    }
  }

  // 获取GTO混合策略
  var strategies;
  try {
    strategies = gtoEngine.getStrategy(scene);
  } catch (e) {
    strategies = null;
  }
  if (!strategies || strategies.length === 0) {
    return toCallAmt > 0 ? { type: 'fold' } : { type: 'check' };
  }

  // 权益与底池赔率（用于判断"弱牌/强牌"，驱动风格权重）
  var equity = 0;
  var potOdds = 0;
  if (match.phase === 'preflop') {
    var tier = gtoEngine.getHandTier(p.hand);
    equity = (tier && tier.equity) || 0;
  } else {
    equity = gtoEngine.estimateEquity(p.hand, match.communityCards) || 0;
  }

  // 松型人格的核心特征：翻前不面对加注时，按概率无视 GTO 范围直接入池
  // （GTO 对大量边缘牌给的是"弃牌"，紧弱/岩石照做，松凶/松弱/浪型则会强行参与）
  // 松凶、浪型多以加注入池；松弱多以溜入（跟注）入池
  if (match.phase === 'preflop' && !facingRaise && style.looseOpen > 0 && Math.random() < style.looseOpen) {
    var raiseShare = style.pfr / Math.max(1, style.vpip);
    var openMove = Math.random() < raiseShare ? 'raise' : 'limp';
    var openAction = moveToAction(openMove, match, seat, scene, style);
    if (openAction && openAction.type !== 'fold') return openAction;
  }

  // 底线保护：权益明显不足且赔率不划算时，按人格倾向弃牌
  if (toCallAmt > 0) {
    potOdds = toCallAmt / (match.pot + toCallAmt);
    if (equity < potOdds * 0.75) {
      var foldP = Math.min(0.95, 0.7 * style.foldBias);
      if (Math.random() < foldP) {
        // 跟注站人格：小注仍愿意跟注看牌
        var stationCall = style.stationCall > 0 &&
          toCallAmt <= match.pot * 0.5 &&
          Math.random() < style.stationCall;
        if (!stationCall) return { type: 'fold' };
      }
    }
  }

  // 依据人格重分配动作频率后再采样
  var weighted = aiStyles.weightStrategies(strategies, style, {
    weak: toCallAmt > 0 && equity > 0 && equity < potOdds,
    strong: equity >= 0.65,
    facingBet: toCallAmt > 0
  });
  var picked = sampleStrategy(weighted);
  var action = moveToAction(picked.move, match, seat, scene, style);

  // 极凶人格的诈唬：本该弃牌时偶尔强行加注施压（浪型最明显）
  if (action.type === 'fold' && toCallAmt > 0 && style.bluff >= 1.8 && Math.random() < 0.16) {
    var bluffAction = moveToAction('raise', match, seat, scene, style);
    if (bluffAction && bluffAction.type !== 'fold') action = bluffAction;
  }

  // 二次校验动作合法性：若非法则退化
  var valid = matchEngine.getValidActions(match, seat);
  var found = false;
  for (var i = 0; i < valid.length; i++) {
    if (valid[i].type === action.type) { found = true; break; }
  }
  if (!found) {
    // 退化为 fold/check
    if (toCallAmt > 0) return { type: 'fold' };
    return { type: 'check' };
  }
  // 加注/下注额度校验
  if ((action.type === 'raise' || action.type === 'bet') && action.amount != null) {
    var constraint = null;
    for (var j = 0; j < valid.length; j++) {
      if (valid[j].type === action.type) { constraint = valid[j]; break; }
    }
    if (constraint) {
      action.amount = Math.min(Math.max(action.amount, constraint.minTo), constraint.maxTo);
    }
  }
  return action;
}

module.exports = {
  chooseAction: chooseAction,
  buildScene: buildScene
};
