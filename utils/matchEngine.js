// matchEngine.js
// 9人桌人机对战引擎 - 完整德州扑克游戏流程
// 发牌/盲注/下注街/摊牌/底池分配（含边池处理）
// AI决策由 aiPlayer.js 提供；此处只负责状态与流程

var pokerModels = require('./pokerModels');
var handEvaluator = require('./handEvaluator');
var aiStyles = require('./aiStyles');

var NUM_SEATS = 9;
var STARTING_STACK = 100; // 100 BB
var SB_AMOUNT = 0.5;
var BB_AMOUNT = 1.0;
var SMALL_BET = 1.0;   // 最小加注差额（翻前常规）
var MIN_RAISE_DELTA = 1.0; // 后街最小加注差额（1BB）

// AI 选手真实姓名池（座位1~8随机分配，打乱后固定）
var AI_NAME_POOL = [
  'Daniel', 'Phil', 'Tom', 'Fedor', 'Bryn', 'Stephen', 'Viktor', 'Jason',
  'Erik', 'Antonio', 'Bertrand', 'Jonathan', 'Mike', 'Sam', 'Justin', 'Chris'
];

// 随机打乱并取前8个名字
function pickAINames() {
  var pool = AI_NAME_POOL.slice();
  for (var i = pool.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
  }
  return pool.slice(0, NUM_SEATS - 1);
}

// 9人桌位置（按行动顺序：BTN为按钮，逆时针UTG先动）
// 索引=距按钮座位数（0=BTN, 1=SB, 2=BB, 3=UTG, 4=UTG1, 5=UTG2, 6=MP, 7=HJ, 8=CO）
var POSITION_NAMES = ['BTN', 'SB', 'BB', 'UTG', 'UTG1', 'UTG2', 'MP', 'HJ', 'CO'];

// 把9人桌位置映射到6人桌GTO范围键（复用 gtoEngine 范围）
function mapToGtoRangeKey(posName) {
  if (posName === 'UTG' || posName === 'UTG1') return 'UTG';
  if (posName === 'UTG2' || posName === 'MP') return 'MP';
  if (posName === 'HJ' || posName === 'CO') return 'CO';
  return posName; // SB, BB, BTN
}

// 把9人桌位置映射到 pokerModels.Position（6人）枚举
function mapToGtoPosition(posName) {
  var key = mapToGtoRangeKey(posName);
  return pokerModels.Position.fromString(key) || pokerModels.Position.UTG;
}

// 创建新对局：9人桌，玩家在座位0，其余为AI（每人分配一种打法风格）
function createMatch() {
  var aiNames = pickAINames();
  // 8 个 AI 座位各分配一种陪练人格（先保证 6 种风格都出现，再随机补足）
  var aiStyleKeys = aiStyles.assign(NUM_SEATS - 1);
  var players = [];
  for (var i = 0; i < NUM_SEATS; i++) {
    players.push({
      seat: i,
      name: i === 0 ? 'You' : aiNames[i - 1],
      isHuman: i === 0,
      aiStyle: i === 0 ? '' : aiStyleKeys[i - 1],
      stack: STARTING_STACK,
      hand: [],
      currentBet: 0,
      totalBet: 0,
      folded: false,
      allIn: false,
      hasActed: false,
      position: '',
      lastAction: '',
      lastActionDisplay: '',
      sittingOut: false // 输光后离座
    });
  }
  return {
    players: players,
    buttonSeat: 0,
    deck: [],
    communityCards: [],
    pot: 0,
    currentBet: 0,
    minRaiseDelta: SMALL_BET,
    phase: 'preflop',
    actingSeat: -1,
    lastAggressorSeat: -1,
    raiseLevel: 0,   // 本轮加注层级（0=未加注/盲注底注，1=开牌加注，2=3bet，3=4bet+）
    handNumber: 0,
    actionLog: [],
    showdownResult: null,
    // 是否「全下跑马」结束这一手：UI 据此延长摊牌展示时间
    ranOut: false,
    finished: false
  };
}

// 兼容旧存档：给缺少 aiStyle 的 AI 座位补上打法风格（返回是否有改动）
function ensureStyles(match) {
  if (!match || !match.players || !match.players.length) return false;
  var missing = false;
  for (var i = 1; i < match.players.length; i++) {
    var p = match.players[i];
    if (p && !p.isHuman && !p.aiStyle) { missing = true; break; }
  }
  if (!missing) return false;
  var keys = aiStyles.assign(match.players.length - 1);
  for (var k = 1; k < match.players.length; k++) {
    var pl = match.players[k];
    if (pl && !pl.isHuman && !pl.aiStyle) pl.aiStyle = keys[k - 1];
  }
  return true;
}

// 开局：移动按钮、发牌、收盲注、设置首个行动位
function startHand(match) {
  if (match.finished) return;
  // 庄家轮转：找到下一个有筹码的座位
  var nextBtn = match.buttonSeat;
  for (var i = 0; i < NUM_SEATS; i++) {
    nextBtn = (nextBtn + 1) % NUM_SEATS;
    if (match.players[nextBtn].stack > 0 && !match.players[nextBtn].sittingOut) break;
  }
  match.buttonSeat = nextBtn;
  match.handNumber++;
  match.phase = 'preflop';
  match.communityCards = [];
  match.pot = 0;
  match.currentBet = 0;
  match.raiseLevel = 0;
  match.actionLog = [];
  match.showdownResult = null;
  match.ranOut = false;

  // 重置每位玩家
  for (var p = 0; p < NUM_SEATS; p++) {
    var pl = match.players[p];
    pl.hand = [];
    pl.currentBet = 0;
    pl.totalBet = 0;
    pl.folded = pl.sittingOut || pl.stack <= 0;
    pl.allIn = false;
    pl.hasActed = false;
    pl.lastAction = '';
    pl.lastActionDisplay = '';
  }

  // 分配位置：BTN=buttonSeat，SB/BB为其后两座
  for (var d = 0; d < NUM_SEATS; d++) {
    var seat = (match.buttonSeat + d) % NUM_SEATS;
    match.players[seat].position = POSITION_NAMES[d];
  }

  // 洗牌发牌
  match.deck = pokerModels.shuffledDeck();
  for (var n = 0; n < 2; n++) {
    for (var s = 0; s < NUM_SEATS; s++) {
      var ps = (match.buttonSeat + 1 + s) % NUM_SEATS;
      if (!match.players[ps].folded) {
        match.players[ps].hand.push(match.deck.shift());
      }
    }
  }

  // 收盲注：SB与BB
  var sbSeat = (match.buttonSeat + 1) % NUM_SEATS;
  var bbSeat = (match.buttonSeat + 2) % NUM_SEATS;
  postBlind(match, sbSeat, SB_AMOUNT);
  postBlind(match, bbSeat, BB_AMOUNT);
  match.currentBet = BB_AMOUNT;
  match.minRaiseDelta = SMALL_BET;
  match.lastAggressorSeat = bbSeat;

  // 翻前首个行动者：BB之后第一位未弃玩家（即UTG）
  match.actingSeat = findNextActor(match, (bbSeat + 1) % NUM_SEATS);

  // 盲注收完就已封闭（例如短码盲注直接全下、其余人弃牌/全下）：没人能被下注，
  // 不该再把行动权交给唯一还有筹码的人，直接跑码摊牌。
  if (isBettingClosed(match)) {
    runOutBoard(match);
    showdown(match);
  }
}

function postBlind(match, seat, amount) {
  var p = match.players[seat];
  var bet = Math.min(amount, p.stack);
  p.stack -= bet;
  p.currentBet = bet;
  p.totalBet = bet;
  match.pot += bet;
  if (p.stack === 0) {
    p.allIn = true;
  }
  // 盲注记入行动日志（详情页显示盲注金额）
  match.actionLog.push({
    seat: seat,
    name: p.name,
    type: 'blinds',
    phase: 'preflop',
    amount: bet
  });
}

// 寻找下一个需要行动的座位（未弃未全下且未完成本轮行动）
function findNextActor(match, startSeat) {
  for (var i = 0; i < NUM_SEATS; i++) {
    var seat = (startSeat + i) % NUM_SEATS;
    var p = match.players[seat];
    if (p.folded || p.allIn) continue;
    // 需要行动：未行动 或 当前下注低于最高注（需补齐/加注）
    if (!p.hasActed) return seat;
    if (p.currentBet < match.currentBet) return seat;
  }
  return -1;
}

// 获取当前可执行动作集合
function getValidActions(match, seat) {
  var p = match.players[seat];
  if (!p || p.folded || p.allIn) return [];
  var toCall = match.currentBet - p.currentBet;
  var actions = [];
  // 弃牌始终可选（即使可免费过牌，玩家也有权弃牌）
  actions.push({ type: 'fold' });
  if (toCall > 0) {
    actions.push({ type: 'call', amount: Math.min(toCall, p.stack) });
    // 加注：至少在当前最高注上再加 minRaiseDelta
    var minRaiseTo = match.currentBet + match.minRaiseDelta;
    if (p.stack + p.currentBet >= minRaiseTo) {
      actions.push({ type: 'raise', minTo: minRaiseTo, maxTo: p.stack + p.currentBet });
    }
  } else {
    // 无人下注：可过牌/下注
    actions.push({ type: 'check' });
    if (p.stack > 0) {
      actions.push({ type: 'bet', minTo: Math.min(match.minRaiseDelta, p.stack), maxTo: p.stack });
    }
  }
  // 全下始终可选（只要还有筹码）
  if (p.stack > 0) {
    actions.push({ type: 'all_in', amount: p.stack });
  }
  return actions;
}

// 执行动作（人类或AI统一入口）
function applyAction(match, seat, actionType, amount) {
  var p = match.players[seat];
  if (!p || p.folded || p.allIn) return false;
  var valid = getValidActions(match, seat);
  var ok = false;
  for (var i = 0; i < valid.length; i++) {
    if (valid[i].type === actionType) { ok = true; break; }
  }
  if (!ok) return false;

  var logEntry = { seat: seat, name: p.name, type: actionType, phase: match.phase, amount: 0 };

  // 查找当前动作类型的约束（minTo/maxTo/amount）
  var constraint = null;
  for (var ci = 0; ci < valid.length; ci++) {
    if (valid[ci].type === actionType) { constraint = valid[ci]; break; }
  }

  if (actionType === 'fold') {
    p.folded = true;
    p.lastAction = 'fold';
    p.lastActionDisplay = 'fold';
  } else if (actionType === 'check') {
    p.lastAction = 'check';
  } else if (actionType === 'call') {
    var toCall = match.currentBet - p.currentBet;
    var pay = Math.min(toCall, p.stack);
    p.stack -= pay;
    p.currentBet += pay;
    p.totalBet += pay;
    match.pot += pay;
    if (p.stack === 0) p.allIn = true;
    p.lastAction = 'call';
    logEntry.amount = pay;
  } else if (actionType === 'bet') {
    var betTo = Math.min(Math.max(amount, constraint.minTo), constraint.maxTo);
    var payBet = betTo - p.currentBet; // postflop currentBet 应为0
    payBet = Math.min(payBet, p.stack);
    p.stack -= payBet;
    p.currentBet = p.currentBet + payBet;
    p.totalBet += payBet;
    match.pot += payBet;
    match.minRaiseDelta = Math.max(match.minRaiseDelta, payBet);
    match.currentBet = p.currentBet;
    match.lastAggressorSeat = seat;
    match.raiseLevel++;
    if (p.stack === 0) p.allIn = true;
    p.lastAction = 'bet';
    logEntry.amount = betTo;
  } else if (actionType === 'raise') {
    var raiseTo = Math.min(Math.max(amount, constraint.minTo), constraint.maxTo);
    var payRaise = raiseTo - p.currentBet;
    payRaise = Math.min(payRaise, p.stack);
    p.stack -= payRaise;
    p.currentBet = p.currentBet + payRaise;
    p.totalBet += payRaise;
    match.pot += payRaise;
    // 新的最小加注差额 = 本轮加注增量
    match.minRaiseDelta = Math.max(match.minRaiseDelta, p.currentBet - match.currentBet);
    match.currentBet = p.currentBet;
    match.lastAggressorSeat = seat;
    match.raiseLevel++;
    if (p.stack === 0) p.allIn = true;
    p.lastAction = 'raise';
    logEntry.amount = raiseTo;
  } else if (actionType === 'all_in') {
    var payAll = p.stack;
    p.stack = 0;
    p.currentBet += payAll;
    p.totalBet += payAll;
    match.pot += payAll;
    p.allIn = true;
    if (p.currentBet > match.currentBet) {
      match.minRaiseDelta = Math.max(match.minRaiseDelta, p.currentBet - match.currentBet);
      match.currentBet = p.currentBet;
      match.lastAggressorSeat = seat;
      match.raiseLevel++;
    }
    p.lastAction = 'all_in';
    logEntry.amount = p.currentBet;
  }
  p.hasActed = true;
  match.actionLog.push(logEntry);

  // 德州扑克规则：弃牌后若仅剩一人未弃，立即结束当手（不发后续公共牌、不摊牌）
  if (actionType === 'fold') {
    var remaining = 0;
    for (var ri = 0; ri < NUM_SEATS; ri++) {
      if (!match.players[ri].folded) remaining++;
    }
    if (remaining <= 1) {
      endHandByFoldWin(match);
      return true;
    }
  }

  // 找下一位行动者；若本轮结束则推进到下一街
  var next = findNextActor(match, (seat + 1) % NUM_SEATS);
  // 边角：短码全下后只剩一个人「还没行动」（典型是大盲的选项），但已无人能被下注，
  // 此时不能再把行动权交给他，直接跑码摊牌。
  if (next !== -1 && isBettingClosed(match)) {
    runOutBoard(match);
    showdown(match);
    return true;
  }
  match.actingSeat = next;
  if (next === -1) {
    advancePhase(match);
  }
  return true;
}

// 下注是否已经封闭：除「最多一个还能行动的玩家」外，其余都已弃牌或全下，
// 且这唯一能行动的玩家不欠注（没有需要跟的筹码）。
// 只要封闭就不可能再产生新的下注 —— 直接跑完公共牌摊牌，不能再让他逐街「过牌」。
function isBettingClosed(match) {
  var canAct = 0;
  var lone = null;
  for (var i = 0; i < NUM_SEATS; i++) {
    var p = match.players[i];
    if (p.folded || p.allIn) continue;
    canAct++;
    lone = p;
  }
  if (canAct === 0) return true;
  if (canAct === 1) return lone.currentBet >= match.currentBet - 0.001;
  return false;
}

// 一次把公共牌补到 5 张：翻牌 3 张 + 转牌 1 张 + 河牌 1 张，每街前先烧一张。
// 此前用 while 逐张推进并且靠 phase 判断结束，全下跑马时只会发出 3 张公牌（少 2 张），
// 属于真实规则错误，这里按「补到 5 张」重写。
function runOutBoard(match) {
  var have = match.communityCards.length;
  if (have >= 5) return;
  match.ranOut = true;
  var targets = [];
  if (have < 3) targets.push(3);
  if (have < 4) targets.push(4);
  if (have < 5) targets.push(5);
  for (var t = 0; t < targets.length; t++) {
    match.deck.shift(); // 烧牌
    while (match.communityCards.length < targets[t] && match.deck.length) {
      match.communityCards.push(match.deck.shift());
    }
  }
}

// 推进到下一阶段：翻牌/转牌/河牌/摊牌
function advancePhase(match) {
  // 重置本轮下注状态
  for (var i = 0; i < NUM_SEATS; i++) {
    match.players[i].currentBet = 0;
    match.players[i].hasActed = false;
    match.players[i].lastAction = '';
  }
  match.currentBet = 0;
  match.minRaiseDelta = MIN_RAISE_DELTA;
  match.raiseLevel = 0;

  if (match.phase === 'preflop') {
    match.phase = 'flop';
    // 烧一张 + 发三张
    match.deck.shift();
    match.communityCards = match.communityCards.concat([match.deck.shift(), match.deck.shift(), match.deck.shift()]);
  } else if (match.phase === 'flop') {
    match.phase = 'turn';
    match.deck.shift();
    match.communityCards.push(match.deck.shift());
  } else if (match.phase === 'turn') {
    match.phase = 'river';
    match.deck.shift();
    match.communityCards.push(match.deck.shift());
  } else if (match.phase === 'river') {
    showdown(match);
    return;
  }

  // 只剩一人（其余全弃）：直接收池，不必再发牌
  var activeCount = 0;
  for (var n = 0; n < NUM_SEATS; n++) {
    if (!match.players[n].folded) activeCount++;
  }
  if (activeCount <= 1) {
    showdown(match);
    return;
  }

  // 下注封闭（常见于「对方已全下、自己也跟注」）：直接发完剩余公牌摊牌。
  // 旧逻辑只判 canActCount === 0，剩一人有筹码时仍会把行动权交给他，
  // 于是翻牌/转牌/河牌每街都要再点一次「过牌」，与真实规则不符。
  if (isBettingClosed(match)) {
    runOutBoard(match);
    showdown(match);
    return;
  }

  // 找后街首位行动者：按钮后第一个未弃未全下玩家
  var start = (match.buttonSeat + 1) % NUM_SEATS;
  var first = -1;
  for (var k = 0; k < NUM_SEATS; k++) {
    var seat = (start + k) % NUM_SEATS;
    var pl = match.players[seat];
    if (!pl.folded && !pl.allIn) { first = seat; break; }
  }
  match.actingSeat = first;
}

// 弃牌致胜：唯一未弃者直接赢得整个底池，不摊牌、不发后续公共牌
// phase 保持当前阶段（不发后续街），showdownResult 设置以便 UI 识别一手结束
function endHandByFoldWin(match) {
  var results = [];
  for (var sr = 0; sr < NUM_SEATS; sr++) {
    results.push({ seat: sr, won: 0, handRank: '', handRankKey: '', isWinner: false, bestCards: [] });
  }
  for (var i = 0; i < NUM_SEATS; i++) {
    if (!match.players[i].folded) {
      match.players[i].stack += match.pot;
      results[i].won = match.pot;
      results[i].isWinner = true;
      break; // 仅一人
    }
  }
  match.showdownResult = results;
  match.actingSeat = -1;
  // 不改 phase（保留当前阶段，表示打到哪一步结束）
  finalizeHand(match);
}

// 摊牌与底池分配（含边池）
function showdown(match) {
  match.phase = 'showdown';
  match.actingSeat = -1;

  // 收集所有有效参赛者（未弃且 totalBet>0）
  var contenders = [];
  for (var i = 0; i < NUM_SEATS; i++) {
    var p = match.players[i];
    if (!p.folded) {
      var ev = handEvaluator.evaluateHand(p.hand.concat(match.communityCards));
      contenders.push({
        seat: i,
        totalBet: p.totalBet,
        rank: ev.rank,
        value: ev.value,
        bestCards: ev.cards,
        handCards: p.hand
      });
    }
  }

  // 若仅剩一人，直接获得全部底池
  if (contenders.length <= 1) {
    var soloResults = [];
    for (var sr = 0; sr < NUM_SEATS; sr++) {
      soloResults.push({ seat: sr, won: 0, handRank: '', handRankKey: '', isWinner: false, bestCards: [] });
    }
    if (contenders.length === 1) {
      match.players[contenders[0].seat].stack += match.pot;
      soloResults[contenders[0].seat].won = match.pot;
      soloResults[contenders[0].seat].isWinner = true;
    }
    match.showdownResult = soloResults;
    finalizeHand(match);
    return;
  }

  // 构建边池
  var levels = [];
  var seenLevel = {};
  for (var c = 0; c < contenders.length; c++) {
    if (!seenLevel[contenders[c].totalBet]) {
      seenLevel[contenders[c].totalBet] = true;
      levels.push(contenders[c].totalBet);
    }
  }
  // 也包含已弃牌玩家贡献的金额层级
  for (var f = 0; f < NUM_SEATS; f++) {
    var fp = match.players[f];
    if (fp.folded && fp.totalBet > 0 && !seenLevel[fp.totalBet]) {
      seenLevel[fp.totalBet] = true;
      levels.push(fp.totalBet);
    }
  }
  levels.sort(function (a, b) { return a - b; });

  var pots = [];
  var prevLevel = 0;
  for (var lv = 0; lv < levels.length; lv++) {
    var level = levels[lv];
    if (level <= prevLevel) continue;
    var potSize = 0;
    for (var pi = 0; pi < NUM_SEATS; pi++) {
      var pp = match.players[pi];
      if (pp.totalBet > prevLevel) {
        potSize += Math.min(pp.totalBet, level) - prevLevel;
      }
    }
    var eligible = contenders.filter(function (c) { return c.totalBet >= level; });
    pots.push({ amount: potSize, eligible: eligible });
    prevLevel = level;
  }

  // 比较手牌并分配每个底池
  var results = [];
  for (var pi2 = 0; pi2 < NUM_SEATS; pi2++) {
    results.push({ seat: pi2, won: 0, handRank: '', handRankKey: '', isWinner: false, bestCards: [] });
  }
  for (var pt = 0; pt < pots.length; pt++) {
    var pot = pots[pt];
    if (pot.amount <= 0 || pot.eligible.length === 0) continue;
    // 找最强手牌
    var best = pot.eligible[0];
    var winners = [best];
    for (var e = 1; e < pot.eligible.length; e++) {
      var cur = pot.eligible[e];
      var cmp = compareContender(cur, best);
      if (cmp > 0) { best = cur; winners = [cur]; }
      else if (cmp === 0) { winners.push(cur); }
    }
    var share = pot.amount / winners.length;
    for (var w = 0; w < winners.length; w++) {
      match.players[winners[w].seat].stack += share;
      results[winners[w].seat].won += share;
      results[winners[w].seat].isWinner = true;
      results[winners[w].seat].handRankKey = winners[w].rank.displayKey;
      results[winners[w].seat].handRank = winners[w].rank.displayKey;
      results[winners[w].seat].bestCards = winners[w].bestCards;
    }
  }
  // 标注所有摊牌者的牌型
  for (var t = 0; t < contenders.length; t++) {
    results[contenders[t].seat].handRankKey = contenders[t].rank.displayKey;
    results[contenders[t].seat].bestCards = contenders[t].bestCards;
  }
  match.showdownResult = results;
  finalizeHand(match);
}

function compareContender(a, b) {
  if (a.rank.ordinal !== b.rank.ordinal) return a.rank.ordinal > b.rank.ordinal ? 1 : -1;
  if (a.value !== b.value) return a.value > b.value ? 1 : -1;
  // 比较 kickers
  var c1 = a.bestCards || [];
  var c2 = b.bestCards || [];
  for (var i = 0; i < c1.length; i++) {
    if (!c2[i]) break;
    if (c1[i].rank.value !== c2[i].rank.value) return c1[i].rank.value > c2[i].rank.value ? 1 : -1;
  }
  return 0;
}

// 一手结束：标记破产玩家、检测是否需重置
function finalizeHand(match) {
  for (var i = 0; i < NUM_SEATS; i++) {
    var p = match.players[i];
    if (p.stack <= 0 && !p.sittingOut) {
      p.sittingOut = true;
    }
  }
  match.finished = false;
}

// 检查是否所有AI都破产（仅剩人类或有筹码玩家<=1）
function isMatchOver(match) {
  var alive = 0;
  var humanAlive = match.players[0].stack > 0;
  for (var i = 0; i < NUM_SEATS; i++) {
    if (match.players[i].stack > 0) alive++;
  }
  return alive <= 1;
}

// 重置人机训练：所有玩家恢复100BB
function resetMatch(match) {
  for (var i = 0; i < NUM_SEATS; i++) {
    match.players[i].stack = STARTING_STACK;
    match.players[i].sittingOut = false;
    match.players[i].folded = false;
    match.players[i].allIn = false;
    match.players[i].hand = [];
    match.players[i].currentBet = 0;
    match.players[i].totalBet = 0;
    match.players[i].hasActed = false;
    match.players[i].lastAction = '';
  }
  match.buttonSeat = 0;
  match.communityCards = [];
  match.pot = 0;
  match.currentBet = 0;
  match.phase = 'preflop';
  match.actingSeat = -1;
  match.lastAggressorSeat = -1;
  match.handNumber = 0;
  match.actionLog = [];
  match.showdownResult = null;
  match.finished = false;
  startHand(match);
}

// 工具：牌的可显示串
function cardDisplay(card) {
  if (!card) return '';
  return card.rank.display + card.suit.symbol;
}

function cardClass(card) {
  if (!card) return '';
  return card.suit.isRed ? 'card-red' : 'card-black';
}

module.exports = {
  NUM_SEATS: NUM_SEATS,
  STARTING_STACK: STARTING_STACK,
  SB_AMOUNT: SB_AMOUNT,
  BB_AMOUNT: BB_AMOUNT,
  POSITION_NAMES: POSITION_NAMES,
  createMatch: createMatch,
  ensureStyles: ensureStyles,
  startHand: startHand,
  applyAction: applyAction,
  getValidActions: getValidActions,
  findNextActor: findNextActor,
  advancePhase: advancePhase,
  isBettingClosed: isBettingClosed,
  runOutBoard: runOutBoard,
  showdown: showdown,
  isMatchOver: isMatchOver,
  resetMatch: resetMatch,
  mapToGtoRangeKey: mapToGtoRangeKey,
  mapToGtoPosition: mapToGtoPosition,
  cardDisplay: cardDisplay,
  cardClass: cardClass,
  getHumanSeat: function () { return 0; }
};
