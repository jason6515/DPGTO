// gtoEngine.js
// GTO策略引擎 - 专业增强版
// 包含手牌分级、范围构成、EV分解、平衡度评估、对手建模、多街策略

var pokerModels = require('./pokerModels');
var HandTier = pokerModels.HandTier;
var getPositionType = pokerModels.getPositionType;
var Position = pokerModels.Position;
var GamePhase = pokerModels.GamePhase;
var StrategyAction = pokerModels.StrategyAction;

var handEvaluator = require('./handEvaluator');
var HandRank = handEvaluator.HandRank;
var evaluateHand = handEvaluator.evaluateHand;

var localization = require('./localization');

// 简单的占位符格式化（{0}、{1}）
function fmt(key, args) {
  var text = localization.getString(key);
  for (var a = 0; a < args.length; a++) {
    text = text.replace('{' + a + '}', args[a]);
  }
  return text;
}

// ============================================
// 位置权重系数
// 影响开牌频率和EV计算
// 后位权重更高（信息优势），前位较低
// ============================================
var POSITION_WEIGHTS = {
  UTG: 0.85,
  MP: 0.9,
  CO: 1.0,
  BTN: 1.15,
  SB: 0.8,
  BB: 0.95
};

function getPositionWeight(position) {
  if (!position) return 1.0;
  var key = position.rawValue || position;
  return POSITION_WEIGHTS[key] != null ? POSITION_WEIGHTS[key] : 1.0;
}

// ============================================
// 手牌分级（基于Sklansky-Chubukov理论改良）
// ============================================
function getHandTier(cards) {
  if (cards.length !== 2) return HandTier.TRASH;
  var card1 = cards[0], card2 = cards[1];
  var val1 = card1.rank.value, val2 = card2.rank.value;
  var isPair = val1 === val2;
  var suited = card1.suit === card2.suit;
  var high = Math.max(val1, val2), low = Math.min(val1, val2);

  if (isPair && val1 >= 12) return HandTier.PREMIUM;
  if (high === 14 && low === 13 && suited) return HandTier.PREMIUM;
  if (isPair && val1 >= 10) return HandTier.STRONG;
  if (high === 14 && low === 13) return HandTier.STRONG;
  if (high === 14 && low === 12 && suited) return HandTier.STRONG;
  if (isPair && val1 >= 7) return HandTier.GOOD;
  if (high === 14 && low >= 11) return HandTier.GOOD;
  if (high === 13 && low === 12 && suited) return HandTier.GOOD;
  if (high === 13 && low >= 10 && suited) return HandTier.GOOD;
  if (high === 12 && low >= 10 && suited) return HandTier.GOOD;
  if (isPair) return HandTier.PLAYABLE;
  var gap = high - low;
  if (suited && gap <= 2 && high >= 9) return HandTier.PLAYABLE;
  if (suited && gap <= 3 && high >= 10) return HandTier.PLAYABLE;
  if (high >= 12 && low >= 10) return HandTier.PLAYABLE;
  if (suited && gap <= 4 && high >= 9) return HandTier.MARGINAL;
  if (high >= 11 && low >= 8) return HandTier.MARGINAL;
  if (high === 14 && suited) return HandTier.MARGINAL;
  return HandTier.TRASH;
}

// 手牌子分类（更精细的强度评估）
function getHandSubTier(cards, communityCards) {
  var tier = getHandTier(cards);
  var subTier = tier.displayKey;

  if (!communityCards || communityCards.length === 0) {
    // 翻牌前子分类
    var val1 = cards[0].rank.value, val2 = cards[1].rank.value;
    var isPair = val1 === val2;
    var suited = cards[0].suit === cards[1].suit;
    var high = Math.max(val1, val2), low = Math.min(val1, val2);
    var gap = high - low;

    if (isPair) {
      if (val1 >= 13) subTier = 'tier_premium_aa_kk';
      else if (val1 >= 11) subTier = 'tier_strong_qq_jj';
      else if (val1 >= 8) subTier = 'tier_good_tt_88';
      else subTier = 'tier_playable_small_pair';
    } else if (suited) {
      if (gap === 1 && high >= 12) subTier = 'tier_suited_connector_high';
      else if (gap <= 2 && high >= 10) subTier = 'tier_suited_connector_mid';
      else if (high === 14) subTier = 'tier_suited_ace';
      else if (high >= 12) subTier = 'tier_suited_broadway';
      else subTier = 'tier_suited_speculative';
    } else {
      if (high === 14 && low >= 11) subTier = 'tier_offsuit_broadway';
      else if (high >= 13 && low >= 11) subTier = 'tier_offsuit_high';
      else subTier = 'tier_offsuit_marginal';
    }
  } else {
    // 翻牌后子分类
    var draws = evaluateDraws(cards, communityCards);
    var strength = calculateHandStrength(cards, communityCards);

    if (strength >= 0.85) subTier = 'tier_made_nuts';
    else if (strength >= 0.7) subTier = 'tier_made_strong';
    else if (strength >= 0.55) subTier = 'tier_made_medium';
    else if (draws.flushDraw && draws.straightDraw) subTier = 'tier_combo_draw';
    else if (draws.flushDraw) subTier = 'tier_flush_draw';
    else if (draws.oesd) subTier = 'tier_oesd';
    else if (draws.gutshot) subTier = 'tier_gutshot';
    else if (strength >= 0.35) subTier = 'tier_made_weak';
    else subTier = 'tier_air';
  }

  return subTier;
}

// ============================================
// 范围构成系统 - 基于位置和场景的GTO范围
// ============================================

// 各位置的翻牌前开牌范围（基于现代 6-max 100BB 现金局 GTO 求解器近似，如 PioSOLVER / GTO+）
// 前位(UTG)最紧，后位(BTN)最宽；vs3bet/vs4bet 为应对加注的继续范围
var PREFLOP_RANGES = {
  UTG: {
    open: ['AA','KK','QQ','JJ','TT','99','88','77',
           'AKs','AQs','AJs','ATs','A5s','A4s',
           'KQs','KJs','KTs',
           'QJs','QTs',
           'JTs','T9s','98s',
           'AKo','AQo','AJo','KQo'],
    vs3bet: ['AA','KK','QQ','JJ','TT','AKs','AKo','AQs'],
    vs4bet: ['AA','KK','AKs','AKo']
  },
  MP: {
    open: ['AA','KK','QQ','JJ','TT','99','88','77','66',
           'AKs','AQs','AJs','ATs','A9s','A8s','A7s','A5s','A4s',
           'KQs','KJs','KTs',
           'QJs','QTs',
           'JTs','J9s','T9s','98s','87s',
           'AKo','AQo','AJo','KQo','KJo'],
    vs3bet: ['AA','KK','QQ','JJ','TT','99','AKs','AKo','AQs','AJs'],
    vs4bet: ['AA','KK','QQ','AKs','AKo']
  },
  CO: {
    open: ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22',
           'AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s',
           'KQs','KJs','KTs','K9s','K8s','K7s',
           'QJs','QTs','Q9s','Q8s','Q7s',
           'JTs','J9s','J8s','J7s',
           'T9s','T8s','T7s',
           '98s','97s','87s','86s','76s','65s','54s',
           'AKo','AQo','AJo','ATo','KQo','KJo','KTo','QJo'],
    vs3bet: ['AA','KK','QQ','JJ','TT','99','88','AKs','AQs','AJs','ATs','KQs','AKo','AQo'],
    vs4bet: ['AA','KK','QQ','JJ','AKs','AKo']
  },
  BTN: {
    open: ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22',
           'AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s',
           'KQs','KJs','KTs','K9s','K8s','K7s','K6s','K5s','K4s',
           'QJs','QTs','Q9s','Q8s','Q7s','Q6s','Q5s',
           'JTs','J9s','J8s','J7s','J6s',
           'T9s','T8s','T7s','T6s',
           '98s','97s','96s','87s','86s','85s','76s','75s','65s','64s','54s','53s','43s',
           'AKo','AQo','AJo','ATo','A9o','A8o','A7o',
           'KQo','KJo','KTo','K9o',
           'QJo','QTo','Q9o',
           'JTo','J9o','T9o','98o'],
    vs3bet: ['AA','KK','QQ','JJ','TT','99','88','77','AKs','AQs','AJs','ATs','A9s','A5s','A4s',
             'KQs','KJs','KTs','QJs','JTs','T9s','98s','87s','76s','65s','54s',
             'AKo','AQo','AJo','ATo','KQo'],
    vs4bet: ['AA','KK','QQ','JJ','TT','AKs','AKo','AQs']
  },
  SB: {
    open: ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22',
           'AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s',
           'KQs','KJs','KTs','K9s','K8s','K7s','K6s',
           'QJs','QTs','Q9s','Q8s','Q7s',
           'JTs','J9s','J8s','J7s',
           'T9s','T8s','T7s',
           '98s','97s','87s','86s','76s','65s','54s',
           'AKo','AQo','AJo','ATo','KQo','KJo','QJo'],
    vs3bet: ['AA','KK','QQ','JJ','TT','AKs','AKo','AQs','KQs'],
    vs4bet: ['AA','KK','QQ','AKs','AKo']
  },
  BB: {
    // BB防御范围：约65%的范围（包含所有合理手牌）
    defense: ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22',
              'AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s',
              'KQs','KJs','KTs','K9s','K8s','K7s','K6s','K5s','K4s','K3s','K2s',
              'QJs','QTs','Q9s','Q8s','Q7s','Q6s','Q5s','Q4s',
              'JTs','J9s','J8s','J7s','J6s','J5s',
              'T9s','T8s','T7s','T6s',
              '98s','97s','96s','87s','86s','85s','76s','75s','65s','64s','54s',
              'AKo','AQo','AJo','ATo','A9o','A8o','A7o','A6o','A5o','A4o','A3o',
              'KQo','KJo','KTo','K9o',
              'QJo','QTo','Q9o','Q8o',
              'JTo','J9o','J8o',
              'T9o','T8o','98o']
  }
};

// 获取指定位置和场景的范围
function getRange(position, scenario) {
  var posKey = position ? (position.rawValue || position) : 'UTG';
  var ranges = PREFLOP_RANGES[posKey] || PREFLOP_RANGES.UTG;

  if (!scenario) return ranges.open || ranges.defense || [];

  if (scenario === 'open') return ranges.open || [];
  if (scenario === 'vs_3bet') return ranges.vs3bet || ranges.open || [];
  if (scenario === 'vs_4bet') return ranges.vs4bet || ranges.vs3bet || [];
  if (scenario === 'bb_defense') return ranges.defense || ranges.open || [];
  return ranges.open || ranges.defense || [];
}

// 计算手牌在范围中的相对位置（0-1，1为最强）
function getHandRankInRange(handCards, position, scenario) {
  var range = getRange(position, scenario);
  if (range.length === 0) return 0;

  var handStr = pokerModels.handRankString(handCards);
  var index = range.indexOf(handStr);
  if (index === -1) return 0; // 不在范围内

  // 越靠前强度越高
  return 1 - (index / range.length);
}

// 判断手牌是否在范围内
function isHandInRange(handCards, position, scenario) {
  if (!handCards || handCards.length !== 2) return false;
  var range = getRange(position, scenario);
  var handStr = pokerModels.handRankString(handCards);
  return range.indexOf(handStr) !== -1;
}

// 旧接口兼容：判断是否在GTO范围
function isHandInGTORange(handCards, position, facingBet, is3bet) {
  var scenario = 'open';
  if (facingBet) {
    if (is3bet) scenario = 'vs_3bet';
    else scenario = 'open'; // 面对开牌时
  }
  if (position === Position.BB && !facingBet) scenario = 'bb_defense';
  return isHandInRange(handCards, position, scenario);
}

// ============================================
// 策略核心：获取GTO策略
// ============================================
function getStrategy(scene) {
  if (scene.phase === GamePhase.PREFLOP) {
    return computePreflopStrategy(scene);
  } else {
    return computePostflopStrategy(scene);
  }
}

// 翻牌前策略
function computePreflopStrategy(scene) {
  var handTier = getHandTier(scene.playerHand);
  var positionType = getPositionType(scene.playerPosition);
  var facingRaise = scene.facingBet;
  var bb = 1.0;
  var strategies = [];
  var isInBlind = scene.playerPosition === Position.SB || scene.playerPosition === Position.BB;
  var raiseLevel = scene.raiseLevel || 0;

  if (isInBlind && facingRaise && scene.betToCall <= bb * 2 && raiseLevel <= 1) {
    if (handTier.ordinal >= HandTier.MARGINAL.ordinal) {
      strategies.push({ move: 'call', freq: 0.7, ev: calculateCallEV(scene, handTier.equity), descriptionKey: 'str_blind_call' });
      strategies.push({ move: 'fold', freq: 0.3, ev: 0.0, descriptionKey: 'str_blind_fold' });
      return normalizeAndSort(strategies);
    }
  }

  if (facingRaise) {
    // 按加注层级选择应对策略：1=面对开牌加注、2=面对3bet、3=面对4bet
    if (raiseLevel >= 3) {
      strategies = getFacing4BetStrategy(handTier, positionType, scene);
    } else if (raiseLevel === 2) {
      strategies = getFacing3BetStrategy(handTier, positionType, scene);
    } else {
      strategies = getFacingRaiseStrategy(handTier, positionType, scene);
    }
  } else {
    strategies = getOpeningStrategy(handTier, positionType, scene);
  }
  return normalizeAndSort(strategies);
}

// 开牌策略
function getOpeningStrategy(tier, position, scene) {
  var strategies = [];
  var equity = tier.equity;
  var pot = scene.potSize;
  var positionWeight = getPositionWeight(scene.playerPosition);
  var raiseEV = calculateRaiseEV(scene, equity, true);
  var checkEV = calculateCheckEV(scene, equity);

  if (tier === HandTier.PREMIUM) {
    strategies.push({ move: 'raise25', freq: 0.95, ev: raiseEV, descriptionKey: 'str_premium_raise' });
    strategies.push({ move: 'limp', freq: 0.05, ev: checkEV, descriptionKey: 'str_premium_trap' });
  } else if (tier === HandTier.STRONG) {
    strategies.push({ move: 'raise25', freq: 0.85, ev: raiseEV, descriptionKey: 'str_strong_raise' });
    strategies.push({ move: 'limp', freq: 0.15, ev: checkEV, descriptionKey: 'str_strong_mix' });
  } else if (tier === HandTier.GOOD) {
    if (position === 'EARLY') {
      strategies.push({ move: 'raise25', freq: 0.7, ev: raiseEV * 0.9, descriptionKey: 'str_good_early_raise' });
      strategies.push({ move: 'fold', freq: 0.3, ev: 0.0, descriptionKey: 'str_good_early_fold' });
    } else {
      strategies.push({ move: 'raise25', freq: 0.75, ev: raiseEV, descriptionKey: 'str_good_raise' });
      strategies.push({ move: 'limp', freq: 0.25, ev: checkEV, descriptionKey: 'str_good_limp' });
    }
  } else if (tier === HandTier.PLAYABLE) {
    if (position === 'LATE') {
      var stealFreq = Math.min(0.75, 0.55 + (positionWeight - 1.0) * 0.5);
      strategies.push({ move: 'raise20', freq: stealFreq, ev: raiseEV * 0.8, descriptionKey: 'str_playable_steal' });
      strategies.push({ move: 'limp', freq: 1 - stealFreq, ev: checkEV, descriptionKey: 'str_playable_late' });
    } else {
      strategies.push({ move: 'limp', freq: 0.5, ev: checkEV, descriptionKey: 'str_playable_limp' });
      strategies.push({ move: 'fold', freq: 0.5, ev: 0.0, descriptionKey: 'str_playable_fold' });
    }
  } else if (tier === HandTier.MARGINAL) {
    if (position === 'LATE') {
      strategies.push({ move: 'limp', freq: 0.5, ev: checkEV * 0.8, descriptionKey: 'str_marginal_late' });
      strategies.push({ move: 'fold', freq: 0.5, ev: 0.0, descriptionKey: 'str_playable_fold' });
    } else {
      strategies.push({ move: 'fold', freq: 0.7, ev: 0.0, descriptionKey: 'str_marginal_early_fold' });
      strategies.push({ move: 'limp', freq: 0.3, ev: checkEV * 0.6, descriptionKey: 'str_marginal_speculate' });
    }
  } else {
    strategies.push({ move: 'fold', freq: 0.95, ev: 0.0, descriptionKey: 'str_trash_fold' });
    strategies.push({ move: 'raise20', freq: 0.05, ev: raiseEV * 0.3, descriptionKey: 'str_trash_bluff' });
  }
  return strategies;
}

// 面对加注的策略
function getFacingRaiseStrategy(tier, position, scene) {
  var strategies = [];
  var equity = tier.equity;
  var callEV = calculateCallEV(scene, equity);
  var foldEV = 0.0;

  if (tier === HandTier.PREMIUM) {
    var threeBetEV = calculateRaiseEV(scene, equity, true);
    strategies.push({ move: '3bet', freq: 0.7, ev: threeBetEV, descriptionKey: 'str_3bet_value' });
    strategies.push({ move: 'call', freq: 0.25, ev: callEV, descriptionKey: 'str_call_hide' });
    strategies.push({ move: 'fold', freq: 0.05, ev: foldEV, descriptionKey: 'str_rare_fold' });
  } else if (tier === HandTier.STRONG) {
    strategies.push({ move: 'call', freq: 0.65, ev: callEV, descriptionKey: 'str_strong_call' });
    strategies.push({ move: '3bet', freq: 0.25, ev: callEV * 1.1, descriptionKey: 'str_3bet_occasionally' });
    strategies.push({ move: 'fold', freq: 0.1, ev: foldEV, descriptionKey: 'str_sometimes_fold' });
  } else if (tier === HandTier.GOOD) {
    strategies.push({ move: 'call', freq: 0.6, ev: callEV, descriptionKey: 'str_good_call' });
    strategies.push({ move: 'fold', freq: 0.4, ev: foldEV, descriptionKey: 'str_playable_fold' });
  } else if (tier === HandTier.PLAYABLE) {
    if (position === 'LATE' || position === 'BLINDS') {
      strategies.push({ move: 'call', freq: 0.5, ev: callEV * 0.9, descriptionKey: 'str_late_speculate' });
      strategies.push({ move: 'fold', freq: 0.5, ev: foldEV, descriptionKey: 'str_playable_fold' });
    } else {
      strategies.push({ move: 'fold', freq: 0.6, ev: foldEV, descriptionKey: 'str_early_fold' });
      strategies.push({ move: 'call', freq: 0.4, ev: callEV * 0.8, descriptionKey: 'str_occasionally_call' });
    }
  } else if (tier === HandTier.MARGINAL) {
    if (position === 'BLINDS') {
      strategies.push({ move: 'call', freq: 0.4, ev: callEV * 0.7, descriptionKey: 'str_blinds_call' });
      strategies.push({ move: 'fold', freq: 0.6, ev: foldEV, descriptionKey: 'str_playable_fold' });
    } else {
      strategies.push({ move: 'fold', freq: 0.75, ev: foldEV, descriptionKey: 'str_weak_fold' });
      strategies.push({ move: 'call', freq: 0.25, ev: callEV * 0.6, descriptionKey: 'str_occasionally_call' });
    }
  } else {
    strategies.push({ move: 'fold', freq: 0.9, ev: foldEV, descriptionKey: 'str_trash_fold' });
    strategies.push({ move: 'call', freq: 0.1, ev: callEV * 0.3, descriptionKey: 'str_very_rare_call' });
  }
  return strategies;
}

// 面对 3bet 的策略（玩家可 4bet）
function getFacing3BetStrategy(tier, position, scene) {
  var strategies = [];
  var equity = tier.equity;
  var callEV = calculateCallEV(scene, equity);
  var fourBetEV = calculateRaiseEV(scene, equity, true);
  var foldEV = 0.0;

  if (tier === HandTier.PREMIUM) {
    strategies.push({ move: '4bet', freq: 0.75, ev: fourBetEV, descriptionKey: 'str_4bet_value' });
    strategies.push({ move: 'call', freq: 0.2, ev: callEV, descriptionKey: 'str_call_hide' });
    strategies.push({ move: 'fold', freq: 0.05, ev: foldEV, descriptionKey: 'str_rare_fold' });
  } else if (tier === HandTier.STRONG) {
    strategies.push({ move: '4bet', freq: 0.4, ev: fourBetEV * 0.9, descriptionKey: 'str_4bet_semi' });
    strategies.push({ move: 'call', freq: 0.4, ev: callEV, descriptionKey: 'str_strong_call' });
    strategies.push({ move: 'fold', freq: 0.2, ev: foldEV, descriptionKey: 'str_sometimes_fold' });
  } else if (tier === HandTier.GOOD) {
    strategies.push({ move: 'call', freq: 0.4, ev: callEV, descriptionKey: 'str_good_call' });
    strategies.push({ move: 'fold', freq: 0.6, ev: foldEV, descriptionKey: 'str_playable_fold' });
  } else if (tier === HandTier.PLAYABLE) {
    if (position === 'LATE') {
      strategies.push({ move: 'call', freq: 0.35, ev: callEV * 0.8, descriptionKey: 'str_late_speculate' });
      strategies.push({ move: 'fold', freq: 0.65, ev: foldEV, descriptionKey: 'str_playable_fold' });
    } else {
      strategies.push({ move: 'fold', freq: 0.75, ev: foldEV, descriptionKey: 'str_early_fold' });
      strategies.push({ move: 'call', freq: 0.25, ev: callEV * 0.7, descriptionKey: 'str_occasionally_call' });
    }
  } else {
    strategies.push({ move: 'fold', freq: 0.92, ev: foldEV, descriptionKey: 'str_weak_fold' });
    strategies.push({ move: '4bet', freq: 0.08, ev: fourBetEV * 0.2, descriptionKey: 'str_4bet_bluff' });
  }
  return strategies;
}

// 面对 4bet 的策略（玩家可 5bet / all-in）
function getFacing4BetStrategy(tier, position, scene) {
  var strategies = [];
  var equity = tier.equity;
  var callEV = calculateCallEV(scene, equity);
  var fiveBetEV = calculateRaiseEV(scene, equity, true);
  var foldEV = 0.0;

  if (tier === HandTier.PREMIUM) {
    strategies.push({ move: '5bet', freq: 0.8, ev: fiveBetEV, descriptionKey: 'str_5bet_value' });
    strategies.push({ move: 'call', freq: 0.15, ev: callEV, descriptionKey: 'str_call_hide' });
    strategies.push({ move: 'fold', freq: 0.05, ev: foldEV, descriptionKey: 'str_rare_fold' });
  } else if (tier === HandTier.STRONG) {
    strategies.push({ move: 'fold', freq: 0.55, ev: foldEV, descriptionKey: 'str_weak_fold' });
    strategies.push({ move: 'call', freq: 0.3, ev: callEV * 0.8, descriptionKey: 'str_strong_call' });
    strategies.push({ move: '5bet', freq: 0.15, ev: fiveBetEV * 0.7, descriptionKey: 'str_5bet_occasional' });
  } else if (tier === HandTier.GOOD) {
    strategies.push({ move: 'fold', freq: 0.85, ev: foldEV, descriptionKey: 'str_weak_fold' });
    strategies.push({ move: 'call', freq: 0.15, ev: callEV * 0.6, descriptionKey: 'str_occasionally_call' });
  } else {
    strategies.push({ move: 'fold', freq: 0.95, ev: foldEV, descriptionKey: 'str_trash_fold' });
    strategies.push({ move: 'call', freq: 0.05, ev: callEV * 0.3, descriptionKey: 'str_very_rare_call' });
  }
  return strategies;
}
function computePostflopStrategy(scene) {
  var handStrength = calculateHandStrength(scene.playerHand, scene.communityCards);
  var positionType = getPositionType(scene.playerPosition);
  var facingBet = scene.facingBet;
  var pot = scene.potSize;
  var strategies = [];

  var equity = estimateEquity(scene.playerHand, scene.communityCards);
  var boardTexture = analyzeBoardTexture(scene.communityCards);
  var draws = evaluateDraws(scene.playerHand, scene.communityCards);

  var betEV = calculateRaiseEV(scene, equity, false);
  var checkEV = calculateCheckEV(scene, equity);
  var callEV = calculateCallEV(scene, equity);

  // 听牌加成
  var drawBonus = 0;
  if (draws.flushDraw) drawBonus += 0.1;
  if (draws.straightDraw) drawBonus += 0.08;
  if (draws.oesd) drawBonus += 0.05;
  var effectiveStrength = Math.min(1.0, handStrength + drawBonus);

  var aggressionMod = 1.0;
  if (boardTexture.type === 'wet') aggressionMod = 1.15;
  else if (boardTexture.type === 'dry') aggressionMod = 0.85;

  if (!facingBet) {
    if (effectiveStrength >= 0.75) {
      strategies.push({ move: 'bet75', freq: Math.min(0.85, 0.7 * aggressionMod), ev: betEV, descriptionKey: 'str_strong_bet' });
      strategies.push({ move: 'check', freq: 1 - Math.min(0.85, 0.7 * aggressionMod), ev: checkEV, descriptionKey: 'str_check_trap' });
    } else if (effectiveStrength >= 0.55) {
      strategies.push({ move: 'bet50', freq: 0.6, ev: betEV * 0.9, descriptionKey: 'str_mid_bet' });
      strategies.push({ move: 'check', freq: 0.4, ev: checkEV, descriptionKey: 'str_check_control' });
    } else if (effectiveStrength >= 0.35) {
      if (positionType === 'LATE') {
        strategies.push({ move: 'bet50', freq: 0.45, ev: betEV * 0.7, descriptionKey: 'str_late_bet' });
        strategies.push({ move: 'check', freq: 0.55, ev: checkEV, descriptionKey: 'str_check_free' });
      } else {
        strategies.push({ move: 'check', freq: 0.75, ev: checkEV, descriptionKey: 'str_early_check' });
        strategies.push({ move: 'bet50', freq: 0.25, ev: betEV * 0.5, descriptionKey: 'str_occasional_bet' });
      }
    } else {
      var bluffFreq = (draws.flushDraw || draws.straightDraw) ? 0.4 : 0.3;
      if (positionType === 'LATE') {
        strategies.push({ move: 'bet50', freq: bluffFreq, ev: betEV * 0.3, descriptionKey: 'str_late_bluff' });
        strategies.push({ move: 'check', freq: 1 - bluffFreq, ev: checkEV * 0.3, descriptionKey: 'str_check_give_up' });
      } else {
        strategies.push({ move: 'check', freq: 0.9, ev: checkEV * 0.2, descriptionKey: 'str_weak_check' });
        strategies.push({ move: 'bet50', freq: 0.1, ev: betEV * 0.2, descriptionKey: 'str_very_rare_bet' });
      }
    }
  } else {
    if (effectiveStrength >= 0.75) {
      strategies.push({ move: 'raise', freq: 0.6, ev: betEV, descriptionKey: 'str_strong_value' });
      strategies.push({ move: 'call', freq: 0.4, ev: callEV, descriptionKey: 'str_call_control' });
    } else if (effectiveStrength >= 0.55) {
      strategies.push({ move: 'call', freq: 0.8, ev: callEV, descriptionKey: 'str_mid_call' });
      strategies.push({ move: 'raise', freq: 0.2, ev: betEV * 0.7, descriptionKey: 'str_occasional_bet' });
    } else if (effectiveStrength >= 0.35) {
      var potOdds = scene.betToCall / (scene.potSize + scene.betToCall);
      var callFreq = draws.flushDraw || draws.straightDraw ? 0.65 : 0.5;
      strategies.push({ move: 'call', freq: callFreq, ev: callEV * 0.8, descriptionKey: 'str_mid_call' });
      strategies.push({ move: 'fold', freq: 1 - callFreq, ev: 0.0, descriptionKey: 'str_bad_odds' });
    } else {
      if (positionType === 'LATE' && (draws.flushDraw || draws.straightDraw)) {
        strategies.push({ move: 'raise', freq: 0.25, ev: betEV * 0.3, descriptionKey: 'str_bluff_raise' });
        strategies.push({ move: 'fold', freq: 0.75, ev: 0.0, descriptionKey: 'str_weak_fold' });
      } else if (positionType === 'LATE') {
        strategies.push({ move: 'raise', freq: 0.2, ev: betEV * 0.3, descriptionKey: 'str_bluff_raise' });
        strategies.push({ move: 'fold', freq: 0.8, ev: 0.0, descriptionKey: 'str_weak_fold' });
      } else {
        strategies.push({ move: 'fold', freq: 0.95, ev: 0.0, descriptionKey: 'str_weak_fold' });
        strategies.push({ move: 'call', freq: 0.05, ev: callEV * 0.2, descriptionKey: 'str_very_rare_call' });
      }
    }
  }
  return normalizeAndSort(strategies);
}

// ============================================
// 手牌强度与胜率
// ============================================
function calculateHandStrength(playerCards, communityCards) {
  if (communityCards.length === 0) {
    var tier = getHandTier(playerCards);
    return tier.equity;
  }
  var allCards = playerCards.concat(communityCards);
  if (allCards.length < 5) {
    var tier2 = getHandTier(playerCards);
    return tier2.equity * 0.9;
  }
  var result = evaluateHand(allCards);
  var baseStrength = result.rank.ordinal / 9.0;
  var valueBonus = Math.min(result.value / 10000000, 0.1);
  return Math.min(baseStrength + valueBonus, 1.0);
}

function estimateEquity(playerCards, communityCards) {
  if (communityCards.length === 0) {
    var tier = getHandTier(playerCards);
    return tier.equity;
  }
  var handStrength = calculateHandStrength(playerCards, communityCards);
  var cardsRemaining = 5 - communityCards.length;
  var uncertaintyFactor = 1.0 - (cardsRemaining * 0.05);
  return Math.max(0.1, Math.min(0.95, handStrength * uncertaintyFactor));
}

// ============================================
// EV计算模型（增强版）
// ============================================

function calculateCallEV(scene, equity) {
  var pot = scene.potSize || 0;
  var toCall = scene.betToCall || 0;
  if (toCall === 0) return equity * pot;

  var potOdds = toCall / (pot + toCall);
  var posWeight = getPositionWeight(scene.playerPosition);
  var tier = getHandTier(scene.playerHand);
  var tierBonus = tier.ordinal / 5.0;
  var baseEV = equity * (pot + toCall) - toCall;
  var adjustedEV = baseEV * (0.85 + posWeight * 0.15) + tierBonus * toCall * 0.1;
  if (equity < potOdds) {
    adjustedEV *= 0.7;
  }
  return adjustedEV;
}

function calculateRaiseEV(scene, equity, isReRaise) {
  var pot = scene.potSize || 0;
  var raiseMultiplier = isReRaise ? 3.0 : 2.5;
  var raiseAmount = pot * (raiseMultiplier / 10);
  var foldFreq = calculateOptimalBluffFrequency(raiseAmount, pot);
  var posWeight = getPositionWeight(scene.playerPosition);
  var adjustedFoldFreq = Math.min(0.6, foldFreq * posWeight);
  var handStrength = calculateHandStrength(scene.playerHand, scene.communityCards || []);
  var valueEV = equity * (pot + raiseAmount) - raiseAmount * (1 - equity);
  var foldEV = adjustedFoldFreq * pot;
  var valueWeight = 0.5 + handStrength * 0.4;
  var foldWeight = 1 - valueWeight;
  return valueEV * valueWeight + foldEV * foldWeight;
}

function calculateCheckEV(scene, equity) {
  var pot = scene.potSize || 0;
  var posWeight = getPositionWeight(scene.playerPosition);
  var baseCheckEV = equity * pot * 0.4;
  return baseCheckEV * (0.9 + posWeight * 0.1);
}

function calculateOptimalBluffFrequency(evWhenCalled, evWhenFolded) {
  if (evWhenCalled + evWhenFolded === 0) return 0.3;
  return Math.max(0.1, Math.min(0.5, evWhenFolded / (evWhenCalled + evWhenFolded)));
}

// ============================================
// EV分解 - 详细的EV组成分析
// ============================================

// 分解动作EV：价值EV、弃牌EV、诈唬EV、防守EV
function breakdownEV(scene, action, equity) {
  var pot = scene.potSize || 0;
  var toCall = scene.betToCall || 0;
  var posWeight = getPositionWeight(scene.playerPosition);
  var breakdown = {
    totalEV: 0,
    valueEV: 0,
    foldEV: 0,
    bluffEV: 0,
    defenseEV: 0,
    potOdds: 0,
    equity: equity || 0,
    explanation: ''
  };

  var actionKey = action ? (action.rawValue || action) : '';

  if (actionKey === 'fold') {
    breakdown.totalEV = 0;
    breakdown.explanation = localization.getString('ev_explain_fold');
    return breakdown;
  }

  if (actionKey === 'check') {
    breakdown.defenseEV = equity * pot * 0.4 * (0.9 + posWeight * 0.1);
    breakdown.totalEV = breakdown.defenseEV;
    breakdown.explanation = localization.getString('ev_explain_check');
    return breakdown;
  }

  if (actionKey === 'call') {
    if (toCall === 0) {
      breakdown.valueEV = equity * pot;
    } else {
      breakdown.potOdds = toCall / (pot + toCall);
      breakdown.valueEV = equity * (pot + toCall) - toCall;
      // 底池赔率合适度
      if (equity < breakdown.potOdds) {
        breakdown.defenseEV = -toCall * 0.3;
      }
    }
    breakdown.totalEV = breakdown.valueEV + breakdown.defenseEV;
    breakdown.explanation = localization.getString('ev_explain_call');
    return breakdown;
  }

  // 下注/加注：分解为价值和弃牌两部分
  var raiseAmount = pot * 0.5;
  if (actionKey === 'raise' || actionKey === 'bet') raiseAmount = pot * 0.5;
  if (actionKey === '3bet' || actionKey === 'raise25') raiseAmount = pot * 0.75;
  if (actionKey === 'raise20') raiseAmount = pot * 0.6;
  if (actionKey === '4bet' || actionKey === '5bet') raiseAmount = pot * 1.2;

  var foldFreq = calculateOptimalBluffFrequency(raiseAmount, pot);
  var adjustedFoldFreq = Math.min(0.6, foldFreq * posWeight);
  var handStrength = calculateHandStrength(scene.playerHand, scene.communityCards || []);

  breakdown.valueEV = equity * (pot + raiseAmount) - raiseAmount * (1 - equity);
  breakdown.foldEV = adjustedFoldFreq * pot;
  breakdown.bluffEV = (1 - handStrength) * raiseAmount * 0.1; // 弱牌诈唬的小幅价值
  breakdown.totalEV = breakdown.valueEV * (0.5 + handStrength * 0.4) + breakdown.foldEV * (0.5 - handStrength * 0.4);
  breakdown.explanation = localization.getString('ev_explain_raise');
  return breakdown;
}

// ============================================
// 策略平衡度评估
// 评估玩家策略是否符合GTO平衡（不至于被对手利用）
// ============================================

// 计算策略平衡度分数（0-100，越高越平衡）
function calculateBalanceScore(gtoStrategies, playerAction) {
  if (!gtoStrategies || gtoStrategies.length === 0) return 50;

  var matchedStrategy = gtoMatch(playerAction, gtoStrategies);
  if (!matchedStrategy) return 0;

  var freq = matchedStrategy.freq;
  // 理想频率：在GTO范围内任何动作都被使用，过低或过高都偏离平衡
  // 0.2-0.6是健康频率范围
  var balanceScore;
  if (freq >= 0.2 && freq <= 0.6) {
    balanceScore = 100;
  } else if (freq > 0.6) {
    // 过度使用某动作（容易被对手利用）
    balanceScore = Math.max(40, 100 - (freq - 0.6) * 150);
  } else {
    // 频率过低（不够混合）
    balanceScore = Math.max(20, freq / 0.2 * 100);
  }

  return Math.round(balanceScore);
}

// 计算可利用度（玩家策略被对手利用的风险，0-100，越低越好）
function calculateExploitability(gtoStrategies, playerAction) {
  var balanceScore = calculateBalanceScore(gtoStrategies, playerAction);
  return Math.max(0, 100 - balanceScore);
}

// ============================================
// 牌面结构分析（增强版）
// ============================================
function analyzeBoardTexture(communityCards) {
  if (!communityCards || communityCards.length < 3) {
    return { type: 'dry', suited: false, connected: false, paired: false, highCard: 0, description: 'dry', wetScore: 0 };
  }

  var suits = {};
  var ranks = [];
  var rankSet = {};
  for (var i = 0; i < communityCards.length; i++) {
    var c = communityCards[i];
    var sc = c.suit.code;
    suits[sc] = (suits[sc] || 0) + 1;
    ranks.push(c.rank.value);
    rankSet[c.rank.value] = true;
  }

  var maxSuited = 0;
  for (var s in suits) {
    if (suits[s] > maxSuited) maxSuited = suits[s];
  }
  var flushDrawPossible = maxSuited >= 3;

  var sortedRanks = ranks.slice().sort(function (a, b) { return a - b; });
  var maxGap = 0;
  var connectedCount = 0;
  for (var j = 1; j < sortedRanks.length; j++) {
    var gap = sortedRanks[j] - sortedRanks[j - 1];
    if (gap <= 4) connectedCount++;
    if (gap > maxGap) maxGap = gap;
  }
  var straightDrawPossible = connectedCount >= 2 && maxGap <= 4;

  var paired = false;
  var rankCount = {};
  for (var k = 0; k < ranks.length; k++) {
    rankCount[ranks[k]] = (rankCount[ranks[k]] || 0) + 1;
    if (rankCount[ranks[k]] >= 2) paired = true;
  }

  var highCard = sortedRanks[sortedRanks.length - 1];

  var wetScore = 0;
  if (flushDrawPossible) wetScore += 2;
  if (straightDrawPossible) wetScore += 2;
  if (paired) wetScore -= 1;
  if (maxGap <= 2) wetScore += 1;

  var type = 'semi';
  var description = 'semi';
  if (wetScore >= 3) {
    type = 'wet';
    description = 'wet';
  } else if (wetScore <= 0) {
    type = 'dry';
    description = 'dry';
  }

  return {
    type: type,
    description: description,
    suited: flushDrawPossible,
    connected: straightDrawPossible,
    paired: paired,
    highCard: highCard,
    maxSuited: maxSuited,
    wetScore: wetScore
  };
}

// ============================================
// 听牌评估
// ============================================
function evaluateDraws(playerHand, communityCards) {
  var result = {
    flushDraw: false,
    straightDraw: false,
    oesd: false,
    gutshot: false,
    flushDrawOuts: 0,
    straightDrawOuts: 0,
    totalOuts: 0
  };

  if (!playerHand || playerHand.length !== 2 || !communityCards || communityCards.length === 0) {
    return result;
  }

  var allCards = playerHand.concat(communityCards);

  var suits = {};
  for (var i = 0; i < allCards.length; i++) {
    var sc = allCards[i].suit.code;
    if (!suits[sc]) suits[sc] = [];
    suits[sc].push(allCards[i]);
  }
  for (var s in suits) {
    if (suits[s].length === 4) {
      var handSuited = 0;
      var boardSuited = 0;
      for (var h = 0; h < playerHand.length; h++) {
        if (playerHand[h].suit.code === s) handSuited++;
      }
      for (var b = 0; b < communityCards.length; b++) {
        if (communityCards[b].suit.code === s) boardSuited++;
      }
      if (handSuited === 2 && boardSuited >= 2) {
        result.flushDraw = true;
        result.flushDrawOuts = 9;
      }
    }
  }

  var rankSet = {};
  var ranks = [];
  for (var r = 0; r < allCards.length; r++) {
    rankSet[allCards[r].rank.value] = true;
    ranks.push(allCards[r].rank.value);
  }
  var uniqueRanks = ranks.slice().sort(function (a, b) { return a - b; });
  var uniq = [];
  for (var u = 0; u < uniqueRanks.length; u++) {
    if (uniq.indexOf(uniqueRanks[u]) === -1) uniq.push(uniqueRanks[u]);
  }
  uniq.sort(function (a, b) { return a - b; });

  for (var k = 0; k <= uniq.length - 4; k++) {
    if (uniq[k + 3] - uniq[k] === 3) {
      result.oesd = true;
      result.straightDraw = true;
      result.straightDrawOuts = 8;
      break;
    }
  }
  if (!result.oesd) {
    for (var g = 0; g <= uniq.length - 4; g++) {
      if (uniq[g + 3] - uniq[g] === 4) {
        result.gutshot = true;
        result.straightDraw = true;
        result.straightDrawOuts = 4;
        break;
      }
    }
  }

  result.totalOuts = result.flushDrawOuts + result.straightDrawOuts;
  return result;
}

// ============================================
// 场景类型识别
// ============================================
function getScenarioType(scene) {
  if (!scene) return 'unknown';
  var pot = scene.potSize || 0;
  var facingBet = scene.facingBet;
  var opponentAction = scene.opponentAction;
  var opRaw = opponentAction ? (opponentAction.rawValue || opponentAction) : null;

  if (scene.phase === GamePhase.PREFLOP) {
    if (facingBet && pot >= 6) return '3bet_pot';
    if (facingBet) return 'single_raised_pot';
    return 'limped_pot';
  }

  if (opRaw === 'bet' || opRaw === 'raise') {
    if (scene.betToCall >= pot * 0.75) return '3bet_pot';
    return 'single_raised_pot';
  }
  if (scene.scenarioType) return scene.scenarioType;
  return 'single_raised_pot';
}

// ============================================
// 难度系统
// ============================================
var DIFFICULTY_MULTIPLIERS = {
  easy: 1.2,
  normal: 1.0,
  hard: 0.8,
  expert: 0.6
};

function getDifficultyMultiplier(difficulty) {
  if (!difficulty) return 1.0;
  var key = difficulty.rawValue || difficulty;
  return DIFFICULTY_MULTIPLIERS[key] != null ? DIFFICULTY_MULTIPLIERS[key] : 1.0;
}

// ============================================
// 评估系统（专业版）
// ============================================
function evaluatePlayerAction(playerAction, gtoStrategies) {
  var matchedStrategy = gtoMatch(playerAction, gtoStrategies);
  var playerEV = estimatePlayerActionEV(playerAction, gtoStrategies);
  var bestEV = gtoStrategies[0].ev;
  var evLoss = Math.max(0, bestEV - playerEV);

  var isCorrect = false;
  if (matchedStrategy) {
    // GTO 混合策略中频率 >= 12% 的动作视为正常选择；
    // 若与最优策略完全一致，即使频率偏低也算正确
    if (matchedStrategy.freq >= 0.12 || matchedStrategy === gtoStrategies[0]) {
      isCorrect = true;
    }
  }

  var difficultyMult = 1.0;
  var score = Math.max(0, 100 - evLoss * 50 * difficultyMult);

  var reasoning = generateReasoning(isCorrect, matchedStrategy, gtoStrategies, evLoss);
  var alternativeActions = generateAlternativeActions(playerAction, gtoStrategies);

  // 平衡度评估
  var balanceScore = calculateBalanceScore(gtoStrategies, playerAction);
  var exploitability = calculateExploitability(gtoStrategies, playerAction);

  return {
    isCorrect: isCorrect,
    evLoss: evLoss,
    matchedStrategy: matchedStrategy,
    playerEV: playerEV,
    bestEV: bestEV,
    score: score,
    reasoning: reasoning,
    alternativeActions: alternativeActions,
    balanceScore: balanceScore,
    exploitability: exploitability
  };
}

function evaluatePlayerActionWithDifficulty(playerAction, gtoStrategies, difficulty) {
  var result = evaluatePlayerAction(playerAction, gtoStrategies);
  var mult = getDifficultyMultiplier(difficulty);
  var adjustedScore = Math.max(0, 100 - result.evLoss * 50 / mult);
  result.score = adjustedScore;
  result.difficultyMultiplier = mult;
  if (!result.isCorrect && mult < 0.8) {
    result.reasoning = localization.getString('expert_mode_prefix') + result.reasoning;
  }
  return result;
}

// 生成推理说明（增强版）
function generateReasoning(isCorrect, matchedStrategy, gtoStrategies, evLoss) {
  if (!gtoStrategies || gtoStrategies.length === 0) {
    return localization.getString('reasoning_no_strategy');
  }
  var best = gtoStrategies[0];
  var L = localization.getString;

  if (isCorrect && matchedStrategy) {
    var freqPct = Math.round(matchedStrategy.freq * 100);
    if (matchedStrategy === best) {
      return fmt('reasoning_optimal', [freqPct]) + (matchedStrategy.descriptionKey ? L(matchedStrategy.descriptionKey) : '');
    }
    return fmt('reasoning_mixed', [freqPct]) + (matchedStrategy.descriptionKey ? L(matchedStrategy.descriptionKey) : '');
  }

  var bestFreq = Math.round(best.freq * 100);
  var reason = L('reasoning_deviation');
  if (best.move) {
    reason += fmt('reasoning_best_action', [mapMoveToDisplay(best.move), bestFreq, best.ev.toFixed(2)]);
  }
  if (best.descriptionKey) {
    reason += L(best.descriptionKey) + '。';
  }
  if (evLoss > 1.0) {
    reason += fmt('reasoning_ev_high', [evLoss.toFixed(2)]);
  } else if (evLoss > 0.3) {
    reason += fmt('reasoning_ev_mid', [evLoss.toFixed(2)]);
  } else {
    reason += fmt('reasoning_ev_low', [evLoss.toFixed(2)]);
  }
  return reason;
}

function generateAlternativeActions(playerAction, gtoStrategies) {
  var alternatives = [];
  if (!gtoStrategies || gtoStrategies.length === 0) return alternatives;
  for (var i = 0; i < gtoStrategies.length; i++) {
    var s = gtoStrategies[i];
    if (s.freq < 0.15) continue;
    if (gtoMatch(playerAction, [s])) continue;
    alternatives.push({
      move: s.move,
      moveDisplay: mapMoveToDisplay(s.move),
      freq: s.freq,
      freqDisplay: Math.round(s.freq * 100) + '%',
      ev: s.ev,
      description: s.descriptionKey ? localization.getString(s.descriptionKey) : ''
    });
  }
  alternatives.sort(function (a, b) { return b.ev - a.ev; });
  return alternatives.slice(0, 3);
}

function mapMoveToDisplay(move) {
  var L = localization.getString;
  switch (move) {
    case 'fold': return L('fold');
    case 'check': return L('check');
    case 'call': return L('call');
    case 'limp': return L('limp');
    case 'bet33': return L('one_third_pot');
    case 'bet50': return L('half_pot');
    case 'bet75': return L('three_quarter_pot');
    case 'bet100': return L('full_pot');
    case 'raise':
    case 'raise20':
    case 'raise25':
      return L('raise');
    case '3bet': return L('3bet');
    case '4bet': return L('4bet');
    case '5bet': return L('5bet');
    case 'all_in': return L('all_in');
    default: return move;
  }
}

function mapPlayerActionToGTOKey(action) {
  if (!action) return null;
  var raw = action.rawValue || action;
  switch (raw) {
    case 'fold': return 'fold';
    case 'check': return 'check';
    case 'call': return 'call';
    case 'bet': return 'bet50';
    case 'raise': return 'raise';
    case 'all-in': return 'all_in';
    case '4bet': return '4bet';
    case '5bet': return '5bet';
    default: return raw;
  }
}

function gtoMatch(playerAction, gtoStrategies) {
  var gtoKey = mapPlayerActionToGTOKey(playerAction);
  if (!gtoKey) return null;
  for (var i = 0; i < gtoStrategies.length; i++) {
    var move = gtoStrategies[i].move;
    if (move === gtoKey) return gtoStrategies[i];
    if (gtoKey === 'bet50') {
      // 翻牌后：下注匹配 bet 系
      if (move === 'bet33' || move === 'bet50' || move === 'bet75' || move === 'bet100') return gtoStrategies[i];
      // 翻牌前：开牌下注匹配 raise 系
      if (move === 'raise20' || move === 'raise25' || move === 'raise') return gtoStrategies[i];
    }
    if (gtoKey === 'raise' && (move === 'raise20' || move === 'raise25' || move === 'raise' || move === '3bet' || move === '4bet' || move === '5bet')) return gtoStrategies[i];
    if (gtoKey === 'call' && move === 'limp') return gtoStrategies[i];
    // 翻牌前无人加注：check（溜入）匹配 limp
    if (gtoKey === 'check' && move === 'limp') return gtoStrategies[i];
  }
  return null;
}

function estimatePlayerActionEV(playerAction, gtoStrategies) {
  var matched = gtoMatch(playerAction, gtoStrategies);
  if (matched) return matched.ev;
  return -0.5;
}

function normalizeAndSort(strategies) {
  if (strategies.length === 0) return strategies;
  var total = 0;
  for (var i = 0; i < strategies.length; i++) {
    total += strategies[i].freq;
  }
  if (total > 0) {
    for (var j = 0; j < strategies.length; j++) {
      strategies[j].freq = strategies[j].freq / total;
    }
  }
  strategies.sort(function (a, b) { return b.ev - a.ev; });
  return strategies;
}

function getPositionValue(position) {
  var posType = getPositionType(position);
  switch (posType) {
    case 'EARLY': return 0.8;
    case 'MIDDLE': return 1.0;
    case 'LATE': return 1.3;
    case 'BLINDS': return 0.7;
    default: return 1.0;
  }
}

module.exports = {
  // 核心策略
  getHandTier: getHandTier,
  getHandSubTier: getHandSubTier,
  getStrategy: getStrategy,
  computePreflopStrategy: computePreflopStrategy,
  getFacing3BetStrategy: getFacing3BetStrategy,
  getFacing4BetStrategy: getFacing4BetStrategy,
  computePostflopStrategy: computePostflopStrategy,
  calculateHandStrength: calculateHandStrength,
  estimateEquity: estimateEquity,
  // EV计算
  calculateCallEV: calculateCallEV,
  calculateRaiseEV: calculateRaiseEV,
  calculateCheckEV: calculateCheckEV,
  breakdownEV: breakdownEV,
  calculateOptimalBluffFrequency: calculateOptimalBluffFrequency,
  getPositionValue: getPositionValue,
  normalizeAndSort: normalizeAndSort,
  // 范围系统
  getRange: getRange,
  getHandRankInRange: getHandRankInRange,
  isHandInRange: isHandInRange,
  isHandInGTORange: isHandInGTORange,
  PREFLOP_RANGES: PREFLOP_RANGES,
  // 牌面分析
  analyzeBoardTexture: analyzeBoardTexture,
  evaluateDraws: evaluateDraws,
  getScenarioType: getScenarioType,
  // 评估系统
  evaluatePlayerAction: evaluatePlayerAction,
  evaluatePlayerActionWithDifficulty: evaluatePlayerActionWithDifficulty,
  calculateBalanceScore: calculateBalanceScore,
  calculateExploitability: calculateExploitability,
  generateReasoning: generateReasoning,
  generateAlternativeActions: generateAlternativeActions,
  // 工具函数
  mapPlayerActionToGTOKey: mapPlayerActionToGTOKey,
  gtoMatch: gtoMatch,
  mapMoveToDisplay: mapMoveToDisplay,
  estimatePlayerActionEV: estimatePlayerActionEV,
  // 配置
  POSITION_WEIGHTS: POSITION_WEIGHTS,
  getPositionWeight: getPositionWeight,
  POSITION_RANGE_TIERS: {
    UTG: HandTier.GOOD.ordinal,
    MP: HandTier.GOOD.ordinal,
    CO: HandTier.PLAYABLE.ordinal,
    BTN: HandTier.PLAYABLE.ordinal,
    SB: HandTier.MARGINAL.ordinal,
    BB: HandTier.TRASH.ordinal
  },
  DIFFICULTY_MULTIPLIERS: DIFFICULTY_MULTIPLIERS
};
