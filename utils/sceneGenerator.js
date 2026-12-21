// sceneGenerator.js
// 场景生成器
// 生成练习用的德州扑克策略场景
// 包含完整多人行动线：前位开牌、跟注、3bet、4bet 等路线

var pokerModels = require('./pokerModels');
var Position = pokerModels.Position;
var GamePhase = pokerModels.GamePhase;
var StackDepth = pokerModels.StackDepth;
var PracticePhaseOption = pokerModels.PracticePhaseOption;
var StrategyAction = pokerModels.StrategyAction;
var shuffledDeck = pokerModels.shuffledDeck;
var drawRandomCards = pokerModels.drawRandomCards;

var PREFLOP_ORDER = ['UTG', 'MP', 'CO', 'BTN', 'SB', 'BB'];

// 生成场景
function generateScene(config) {
  var phaseOption = config.phaseOption || PracticePhaseOption.MIXED;
  var stackDepth = config.stackDepth || StackDepth.DEEP;
  var phase = selectPhase(phaseOption);
  var deck = shuffledDeck();
  var playerHand = drawRandomCards(2, deck);
  var playerPosition = selectPosition();
  var communityCards = generateBoardCards(phase, deck);

  var scene = {
    playerHand: playerHand,
    communityCards: communityCards,
    playerPosition: playerPosition,
    phase: phase,
    stackDepth: stackDepth,
    potSize: 0,
    betToCall: 0,
    facingBet: false,
    opponentAction: null,
    actionLine: [],
    raiseLevel: 0
  };

  if (phase === GamePhase.PREFLOP) {
    setupPreflopScene(scene, deck, config.forceRaise);
  } else {
    setupPostflopScene(scene, deck);
  }

  return scene;
}

// 选择阶段
function selectPhase(phaseOption) {
  if (phaseOption === PracticePhaseOption.PREFLOP_ONLY) {
    return GamePhase.PREFLOP;
  } else if (phaseOption === PracticePhaseOption.POSTFLOP_ONLY) {
    var phases = [GamePhase.FLOP, GamePhase.TURN, GamePhase.RIVER];
    return phases[Math.floor(Math.random() * phases.length)];
  } else {
    if (Math.random() < 0.5) {
      return GamePhase.PREFLOP;
    } else {
      var postPhases = [GamePhase.FLOP, GamePhase.TURN, GamePhase.RIVER];
      return postPhases[Math.floor(Math.random() * postPhases.length)];
    }
  }
}

// 选择位置
function selectPosition() {
  var positions = Position.allCases;
  return positions[Math.floor(Math.random() * positions.length)];
}

// 生成公共牌
function generateBoardCards(phase, deck) {
  if (phase === GamePhase.PREFLOP) {
    return [];
  } else if (phase === GamePhase.FLOP) {
    return drawRandomCards(3, deck);
  } else if (phase === GamePhase.TURN) {
    return drawRandomCards(4, deck);
  } else if (phase === GamePhase.RIVER) {
    return drawRandomCards(5, deck);
  }
  return [];
}

// 设置翻牌前场景（含完整行动线）
function setupPreflopScene(scene, deck, forceRaise) {
  var line = buildPreflopActionLine(scene, forceRaise);
  scene.actionLine = line.line;
  scene.raiseLevel = line.raiseLevel;
  scene.potSize = line.potSize;
  scene.betToCall = line.betToCall;
  scene.facingBet = line.facingBet;
  scene.opponentAction = line.opponentAction;
}

// 构建翻牌前行动线
// 路线类型：
//   0 = 无人加注（limp / open）
//   1 = 单加注底池（open raise + 1 caller / 直接面对加注）
//   2 = 3bet 底池
//   3 = 4bet 底池
function buildPreflopActionLine(scene, forceRaise) {
  var bb = 1;
  var sb = 0.5;
  var playerKey = scene.playerPosition.rawValue;
  var playerIdx = PREFLOP_ORDER.indexOf(playerKey);

  // 选择路线（前置位置不足时自动降级）
  var route;
  if (forceRaise) {
    route = 2;
  } else {
    var r = Math.random();
    if (r < 0.22) route = 0;
    else if (r < 0.5) route = 1;
    else if (r < 0.8) route = 2;
    else route = 3;
  }
  var need = route + 1;
  while (need > playerIdx && route > 0) {
    route--;
    need = route + 1;
  }

  var line = [];
  var pot = bb + sb;          // 底池初始值
  var currentBet = bb;        // 当前最高注额
  var myCommit = (playerKey === 'SB' ? sb : (playerKey === 'BB' ? bb : 0));
  var raiseCount = 0;
  var lastRaiseAmount = 0;    // 上一次加注额（用于3bet/4bet尺寸）

  // 为玩家之前的位置指派动作
  var frontPositions = [];
  for (var i = 0; i < playerIdx; i++) {
    frontPositions.push(PREFLOP_ORDER[i]);
  }

  // 随机决定 front 各位置动作
  var template = [];
  if (route === 0) {
    // 无人加注：开牌或全部溜入
    var openerIdx = Math.floor(Math.random() * frontPositions.length);
    for (var a = 0; a < frontPositions.length; a++) {
      if (a === openerIdx) {
        template.push({ action: 'raise', size: 2 + Math.floor(Math.random() * 2) }); // 2~3BB
      } else {
        template.push({ action: Math.random() < 0.4 ? 'fold' : 'limp' });
      }
    }
  } else if (route === 1) {
    // 单加注：1个开牌 + 其余fold/limp，最后1个可call
    var openIdx = Math.floor(Math.random() * (frontPositions.length - 1));
    var callIdx = frontPositions.length - 1;
    for (var b = 0; b < frontPositions.length; b++) {
      if (b === openIdx) {
        template.push({ action: 'raise', size: 2.5 + Math.random() * 1.5 }); // 2.5~4BB
      } else if (b === callIdx && callIdx !== openIdx) {
        template.push({ action: 'call' });
      } else {
        template.push({ action: 'fold' });
      }
    }
  } else if (route === 2) {
    // 3bet 底池：开牌 + 3bet（+ 可选call）
    var openIdx2 = 0;
    var threeIdx = frontPositions.length - 1;
    for (var c = 0; c < frontPositions.length; c++) {
      if (c === openIdx2) {
        template.push({ action: 'raise', size: 2.5 + Math.random() * 1 }); // 2.5~3.5BB
      } else if (c === threeIdx) {
        template.push({ action: '3bet' });
      } else {
        template.push({ action: c === 1 ? 'call' : 'fold' });
      }
    }
  } else {
    // 4bet 底池：开牌 + 3bet + 4bet
    var openIdx3 = 0;
    var threeIdx3 = frontPositions.length - 2;
    var fourIdx3 = frontPositions.length - 1;
    for (var d = 0; d < frontPositions.length; d++) {
      if (d === openIdx3) {
        template.push({ action: 'raise', size: 2.5 + Math.random() * 1 });
      } else if (d === threeIdx3) {
        template.push({ action: '3bet' });
      } else if (d === fourIdx3) {
        template.push({ action: '4bet' });
      } else {
        template.push({ action: 'fold' });
      }
    }
  }

  // 执行模板，累计底池与注额
  for (var t = 0; t < template.length; t++) {
    var pos = frontPositions[t];
    var act = template[t];
    var committed = (pos === 'SB' ? sb : (pos === 'BB' ? bb : 0));
    var entry = { pos: pos, action: act.action };

    if (act.action === 'raise') {
      var total = Math.round(act.size * 10) / 10;
      pot += total - committed;
      currentBet = total;
      raiseCount = 1;
      lastRaiseAmount = total;
      entry.amount = total;
    } else if (act.action === '3bet') {
      var threeBet = Math.round((currentBet * 3 + Math.random() * currentBet) * 10) / 10;
      pot += threeBet - committed;
      currentBet = threeBet;
      raiseCount = 2;
      lastRaiseAmount = threeBet;
      entry.amount = threeBet;
    } else if (act.action === '4bet') {
      var fourBet = Math.round((lastRaiseAmount * 2.4 + currentBet) * 10) / 10;
      pot += fourBet - committed;
      currentBet = fourBet;
      raiseCount = 3;
      lastRaiseAmount = fourBet;
      entry.amount = fourBet;
    } else if (act.action === 'call') {
      pot += currentBet - committed;
      entry.amount = currentBet;
    } else if (act.action === 'limp') {
      pot += currentBet - committed; // currentBet=bb
      entry.amount = currentBet;
    } else {
      entry.amount = 0;
    }
    line.push(entry);
  }

  // 玩家视角：仅当已发生加注且注额高于玩家投入时视为面对下注
  var facingBet = raiseCount > 0 && currentBet > myCommit + 0.01;
  var betToCall = facingBet ? Math.round((currentBet - myCommit) * 10) / 10 : 0;
  var potSize = Math.round(pot * 10) / 10;

  // 玩家面对的加注层级：raiseCount 即已发生加注次数
  var playerLevel = Math.max(0, Math.min(3, raiseCount));

  return {
    line: line,
    raiseLevel: playerLevel,
    potSize: potSize,
    betToCall: betToCall,
    facingBet: facingBet,
    opponentAction: facingBet ? (raiseCount === 1 ? StrategyAction.RAISE : StrategyAction.RAISE) : (line.length > 0 ? StrategyAction.CHECK : null)
  };
}

// 设置翻牌后场景（含简短行动线）
function setupPostflopScene(scene, deck) {
  var basePot = 3 + Math.floor(Math.random() * 8);
  var line = [];
  var pot = basePot;
  var myCommit = 0;
  var facingBet = false;
  var betToCall = 0;
  var currentBet = 0;

  // 随机决定对手是否下注（动作序列：位置顺序简化为一/两名对手）
  var order = ['CO', 'BTN', 'SB', 'BB'];
  var playerKey = scene.playerPosition.rawValue;
  // 构造对手：玩家前后各一到两名
  var opps = [];
  for (var i = 0; i < order.length; i++) {
    if (order[i] !== playerKey) opps.push(order[i]);
    if (opps.length >= 2) break;
  }
  var opponentBets = Math.random() < 0.5;

  if (opponentBets && opps.length > 0) {
    var betFraction = [0.33, 0.5, 0.66, 1.0][Math.floor(Math.random() * 4)];
    var betAmount = Math.round(basePot * betFraction);
    // 对手下注行动线：前一对手过牌，后一对手下注
    line.push({ pos: opps[0], action: 'check', amount: 0 });
    pot += betAmount;
    currentBet = betAmount;
    line.push({ pos: opps[1] || opps[0], action: 'bet', amount: betAmount });
    facingBet = true;
    betToCall = betAmount;
  } else {
    line.push({ pos: opps[0], action: 'check', amount: 0 });
  }

  scene.potSize = pot;
  scene.betToCall = betToCall;
  scene.facingBet = facingBet;
  scene.opponentAction = opponentBets ? StrategyAction.BET : StrategyAction.CHECK;
  scene.raiseLevel = facingBet ? 1 : 0;
  scene.actionLine = line;
}

// 生成场景描述
function getSceneDescription(scene) {
  var phaseKey = scene.phase.displayKey;
  var positionKey = '';
  var posType = pokerModels.getPositionType(scene.playerPosition);
  if (posType === 'EARLY') positionKey = 'early';
  else if (posType === 'MIDDLE') positionKey = 'middle';
  else if (posType === 'LATE') positionKey = 'late';
  else if (posType === 'BLINDS') positionKey = 'blinds';

  return {
    phase: phaseKey,
    position: positionKey,
    facingBet: scene.facingBet,
    potSize: scene.potSize,
    betToCall: scene.betToCall,
    raiseLevel: scene.raiseLevel
  };
}

module.exports = {
  generateScene: generateScene,
  selectPhase: selectPhase,
  selectPosition: selectPosition,
  generateBoardCards: generateBoardCards,
  setupPreflopScene: setupPreflopScene,
  setupPostflopScene: setupPostflopScene,
  buildPreflopActionLine: buildPreflopActionLine,
  getSceneDescription: getSceneDescription,
  PREFLOP_ORDER: PREFLOP_ORDER
};
