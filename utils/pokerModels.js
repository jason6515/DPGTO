// pokerModels.js
// 德州扑克策略教学 - 数据模型和枚举
// 纯策略教学工具

// 花色
var SUITS = {
  SPADES: { symbol: '\u2660', isRed: false, code: 's' },
  HEARTS: { symbol: '\u2665', isRed: true, code: 'h' },
  DIAMONDS: { symbol: '\u2666', isRed: true, code: 'd' },
  CLUBS: { symbol: '\u2663', isRed: false, code: 'c' }
};

// 点数
var RANKS = {
  TWO: { display: '2', value: 2 },
  THREE: { display: '3', value: 3 },
  FOUR: { display: '4', value: 4 },
  FIVE: { display: '5', value: 5 },
  SIX: { display: '6', value: 6 },
  SEVEN: { display: '7', value: 7 },
  EIGHT: { display: '8', value: 8 },
  NINE: { display: '9', value: 9 },
  TEN: { display: 'T', value: 10 },
  JACK: { display: 'J', value: 11 },
  QUEEN: { display: 'Q', value: 12 },
  KING: { display: 'K', value: 13 },
  ACE: { display: 'A', value: 14 }
};

// 游戏阶段
var GamePhase = {
  PREFLOP: { rawValue: 'preflop', displayKey: 'preflop' },
  FLOP: { rawValue: 'flop', displayKey: 'flop' },
  TURN: { rawValue: 'turn', displayKey: 'turn' },
  RIVER: { rawValue: 'river', displayKey: 'river' }
};
GamePhase.allCases = [GamePhase.PREFLOP, GamePhase.FLOP, GamePhase.TURN, GamePhase.RIVER];
GamePhase.fromString = function (s) {
  for (var key in GamePhase) {
    if (GamePhase[key] && GamePhase[key].rawValue === s) return GamePhase[key];
  }
  return null;
};

// 位置
var Position = {
  UTG: { rawValue: 'UTG', order: 0, postflopOrder: 2 },
  MP: { rawValue: 'MP', order: 1, postflopOrder: 3 },
  CO: { rawValue: 'CO', order: 2, postflopOrder: 4 },
  BTN: { rawValue: 'BTN', order: 3, postflopOrder: 5 },
  SB: { rawValue: 'SB', order: 4, postflopOrder: 0 },
  BB: { rawValue: 'BB', order: 5, postflopOrder: 1 }
};
Position.allCases = [Position.UTG, Position.MP, Position.CO, Position.BTN, Position.SB, Position.BB];
Position.fromString = function (s) {
  for (var key in Position) {
    if (Position[key] && Position[key].rawValue === s) return Position[key];
  }
  return null;
};

// 位置类型
function getPositionType(pos) {
  if (pos === Position.UTG || pos === Position.MP) return 'EARLY';
  if (pos === Position.CO) return 'MIDDLE';
  if (pos === Position.BTN) return 'LATE';
  if (pos === Position.SB || pos === Position.BB) return 'BLINDS';
  return 'EARLY';
}

// 单位深度
var StackDepth = {
  SHALLOW: { rawValue: '20', unitCount: 20 },
  MEDIUM: { rawValue: '50', unitCount: 50 },
  DEEP: { rawValue: '100', unitCount: 100 }
};
StackDepth.allCases = [StackDepth.SHALLOW, StackDepth.MEDIUM, StackDepth.DEEP];
StackDepth.fromString = function (s) {
  for (var key in StackDepth) {
    if (StackDepth[key] && StackDepth[key].rawValue === s) return StackDepth[key];
  }
  return null;
};

// 练习阶段选项
var PracticePhaseOption = {
  PREFLOP_ONLY: { rawValue: 'preflop_only' },
  POSTFLOP_ONLY: { rawValue: 'postflop_only' },
  MIXED: { rawValue: 'mixed' }
};
PracticePhaseOption.allCases = [PracticePhaseOption.PREFLOP_ONLY, PracticePhaseOption.POSTFLOP_ONLY, PracticePhaseOption.MIXED];
PracticePhaseOption.fromString = function (s) {
  for (var key in PracticePhaseOption) {
    if (PracticePhaseOption[key] && PracticePhaseOption[key].rawValue === s) return PracticePhaseOption[key];
  }
  return null;
};

// 行动类型
var StrategyAction = {
  FOLD: { rawValue: 'fold', displayKey: 'fold' },
  CHECK: { rawValue: 'check', displayKey: 'check' },
  CALL: { rawValue: 'call', displayKey: 'call' },
  BET: { rawValue: 'bet', displayKey: 'bet' },
  RAISE: { rawValue: 'raise', displayKey: 'raise' },
  THREE_BET: { rawValue: '3bet', displayKey: '3bet' },
  FOUR_BET: { rawValue: '4bet', displayKey: '4bet' },
  FIVE_BET: { rawValue: '5bet', displayKey: '5bet' },
  ALL_IN: { rawValue: 'all-in', displayKey: 'all_in' }
};
StrategyAction.allCases = [StrategyAction.FOLD, StrategyAction.CHECK, StrategyAction.CALL, StrategyAction.BET, StrategyAction.RAISE, StrategyAction.THREE_BET, StrategyAction.FOUR_BET, StrategyAction.FIVE_BET, StrategyAction.ALL_IN];
StrategyAction.fromString = function (s) {
  for (var key in StrategyAction) {
    if (StrategyAction[key] && StrategyAction[key].rawValue === s) return StrategyAction[key];
  }
  return null;
};

// 手牌等级
var HandTier = {
  TRASH: { displayKey: 'tier_trash', equity: 0.30, ordinal: 0 },
  MARGINAL: { displayKey: 'tier_marginal', equity: 0.40, ordinal: 1 },
  PLAYABLE: { displayKey: 'tier_playable', equity: 0.50, ordinal: 2 },
  GOOD: { displayKey: 'tier_good', equity: 0.60, ordinal: 3 },
  STRONG: { displayKey: 'tier_strong', equity: 0.70, ordinal: 4 },
  PREMIUM: { displayKey: 'tier_premium', equity: 0.85, ordinal: 5 }
};

// 牌组工具
function createFullDeckCorrect() {
  var deck = [];
  var suitKeys = ['SPADES', 'HEARTS', 'DIAMONDS', 'CLUBS'];
  var rankKeys = ['TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'JACK', 'QUEEN', 'KING', 'ACE'];
  for (var si = 0; si < suitKeys.length; si++) {
    for (var ri = 0; ri < rankKeys.length; ri++) {
      deck.push({ suit: SUITS[suitKeys[si]], rank: RANKS[rankKeys[ri]] });
    }
  }
  return deck;
}

function shuffledDeck() {
  var deck = createFullDeckCorrect();
  // Fisher-Yates shuffle
  for (var i = deck.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var temp = deck[i];
    deck[i] = deck[j];
    deck[j] = temp;
  }
  return deck;
}

function drawRandomCards(count, deck) {
  var drawn = [];
  for (var i = 0; i < count; i++) {
    if (deck.length > 0) {
      drawn.push(deck.shift());
    }
  }
  return drawn;
}

function cardShortString(card) {
  return card.rank.display + card.suit.code;
}

function cardDisplayString(card) {
  return card.rank.display + card.suit.symbol;
}

function handRankString(cards) {
  if (cards.length < 2) return '';
  var sorted = cards.slice().sort(function (a, b) { return b.rank.value - a.rank.value; });
  var suited = sorted[0].suit === sorted[1].suit;
  var high = sorted[0].rank.display;
  var low = sorted[1].rank.display;
  if (sorted[0].rank === sorted[1].rank) {
    return high + high;
  } else if (suited) {
    return high + low + 's';
  } else {
    return high + low + 'o';
  }
}

module.exports = {
  SUITS: SUITS,
  RANKS: RANKS,
  GamePhase: GamePhase,
  Position: Position,
  StackDepth: StackDepth,
  PracticePhaseOption: PracticePhaseOption,
  StrategyAction: StrategyAction,
  HandTier: HandTier,
  getPositionType: getPositionType,
  createFullDeck: createFullDeckCorrect,
  shuffledDeck: shuffledDeck,
  drawRandomCards: drawRandomCards,
  cardShortString: cardShortString,
  cardDisplayString: cardDisplayString,
  handRankString: handRankString
};
