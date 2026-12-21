// handEvaluator.js
// 手牌评估逻辑
// 将Kotlin的HandEvaluator转换为JS
// 保留所有手牌评估逻辑（皇家同花顺到高牌）

var pokerModels = require('./pokerModels');
var SUITS = pokerModels.SUITS;
var RANKS = pokerModels.RANKS;

var HandRank = {
  HIGH_CARD: { ordinal: 0, displayKey: 'hand_rank_high_card' },
  ONE_PAIR: { ordinal: 1, displayKey: 'hand_rank_one_pair' },
  TWO_PAIR: { ordinal: 2, displayKey: 'hand_rank_two_pair' },
  THREE_OF_A_KIND: { ordinal: 3, displayKey: 'hand_rank_three_of_a_kind' },
  STRAIGHT: { ordinal: 4, displayKey: 'hand_rank_straight' },
  FLUSH: { ordinal: 5, displayKey: 'hand_rank_flush' },
  FULL_HOUSE: { ordinal: 6, displayKey: 'hand_rank_full_house' },
  FOUR_OF_A_KIND: { ordinal: 7, displayKey: 'hand_rank_four_of_a_kind' },
  STRAIGHT_FLUSH: { ordinal: 8, displayKey: 'hand_rank_straight_flush' },
  ROYAL_FLUSH: { ordinal: 9, displayKey: 'hand_rank_royal_flush' }
};

function evaluateHand(cards) {
  if (cards.length < 5) {
    return { rank: HandRank.HIGH_CARD, value: 0, cards: cards };
  }
  var sorted = cards.slice().sort(function (a, b) { return b.rank.value - a.rank.value; });

  var rf = checkRoyalFlush(sorted);
  if (rf) return rf;
  var sf = checkStraightFlush(sorted);
  if (sf) return sf;
  var fk = checkFourOfAKind(sorted);
  if (fk) return fk;
  var fh = checkFullHouse(sorted);
  if (fh) return fh;
  var fl = checkFlush(sorted);
  if (fl) return fl;
  var st = checkStraight(sorted);
  if (st) return st;
  var tk = checkThreeOfAKind(sorted);
  if (tk) return tk;
  var tp = checkTwoPair(sorted);
  if (tp) return tp;
  var op = checkOnePair(sorted);
  if (op) return op;

  return { rank: HandRank.HIGH_CARD, value: sorted[0].rank.value, cards: sorted.slice(0, 5) };
}

function checkRoyalFlush(cards) {
  var sf = checkStraightFlush(cards);
  if (sf && sf.rank === HandRank.STRAIGHT_FLUSH && sf.cards[0].rank.value === 14) {
    return { rank: HandRank.ROYAL_FLUSH, value: 9000000, cards: sf.cards };
  }
  return null;
}

function checkStraightFlush(cards) {
  var suitKeys = ['SPADES', 'HEARTS', 'DIAMONDS', 'CLUBS'];
  for (var si = 0; si < suitKeys.length; si++) {
    var suit = SUITS[suitKeys[si]];
    var suitedCards = cards.filter(function (c) { return c.suit === suit; });
    if (suitedCards.length >= 5) {
      var straight = checkStraight(suitedCards);
      if (straight) {
        var highCard = straight.cards[0].rank.value;
        return { rank: HandRank.STRAIGHT_FLUSH, value: 8000000 + highCard * 10000, cards: straight.cards };
      }
    }
  }
  return null;
}

function checkFourOfAKind(cards) {
  var groups = {};
  for (var i = 0; i < cards.length; i++) {
    var rv = cards[i].rank.value;
    if (!groups[rv]) groups[rv] = [];
    groups[rv].push(cards[i]);
  }
  for (var rv in groups) {
    if (groups[rv].length >= 4) {
      var kicker = cards.find(function (c) { return c.rank.value !== parseInt(rv); });
      var value = 7000000 + parseInt(rv) * 10000 + (kicker ? kicker.rank.value : 0);
      return { rank: HandRank.FOUR_OF_A_KIND, value: value, cards: groups[rv].concat(kicker ? [kicker] : []) };
    }
  }
  return null;
}

function checkFullHouse(cards) {
  var groups = {};
  for (var i = 0; i < cards.length; i++) {
    var rv = cards[i].rank.value;
    if (!groups[rv]) groups[rv] = [];
    groups[rv].push(cards[i]);
  }
  var threes = [];
  var pairs = [];
  for (var rv in groups) {
    if (groups[rv].length >= 3) {
      threes.push({ rank: parseInt(rv), cards: groups[rv].slice(0, 3) });
    } else if (groups[rv].length >= 2) {
      pairs.push({ rank: parseInt(rv), cards: groups[rv].slice(0, 2) });
    }
  }
  if (threes.length > 0) {
    threes.sort(function (a, b) { return b.rank - a.rank; });
    var bestThree = threes[0];
    var remaining = cards.filter(function (c) { return c.rank.value !== bestThree.rank; });
    var remGroups = {};
    for (var i = 0; i < remaining.length; i++) {
      var rv = remaining[i].rank.value;
      if (!remGroups[rv]) remGroups[rv] = [];
      remGroups[rv].push(remaining[i]);
    }
    var remPairs = [];
    for (var rv in remGroups) {
      if (remGroups[rv].length >= 2) {
        remPairs.push({ rank: parseInt(rv), cards: remGroups[rv].slice(0, 2) });
      }
    }
    remPairs.sort(function (a, b) { return b.rank - a.rank; });
    if (remPairs.length > 0) {
      var value = 6000000 + bestThree.rank * 10000 + remPairs[0].rank * 100;
      return { rank: HandRank.FULL_HOUSE, value: value, cards: bestThree.cards.concat(remPairs[0].cards) };
    }
  }
  return null;
}

function checkFlush(cards) {
  var suitKeys = ['SPADES', 'HEARTS', 'DIAMONDS', 'CLUBS'];
  for (var si = 0; si < suitKeys.length; si++) {
    var suit = SUITS[suitKeys[si]];
    var suitedCards = cards.filter(function (c) { return c.suit === suit; }).sort(function (a, b) { return b.rank.value - a.rank.value; });
    if (suitedCards.length >= 5) {
      var top5 = suitedCards.slice(0, 5);
      var value = 5000000;
      for (var i = 0; i < top5.length; i++) {
        value += top5[i].rank.value * Math.pow(10, 4 - i);
      }
      return { rank: HandRank.FLUSH, value: value, cards: top5 };
    }
  }
  return null;
}

function checkStraight(cards) {
  var seen = {};
  var uniqueRanks = [];
  for (var i = 0; i < cards.length; i++) {
    var rv = cards[i].rank.value;
    if (!seen[rv]) {
      seen[rv] = cards[i];
      uniqueRanks.push(rv);
    }
  }
  uniqueRanks.sort(function (a, b) { return b - a; });
  if (uniqueRanks.length < 5) return null;

  for (var i = 0; i <= uniqueRanks.length - 5; i++) {
    if (uniqueRanks[i] - uniqueRanks[i + 4] === 4) {
      var straightCards = [];
      for (var j = i; j < i + 5; j++) {
        straightCards.push(seen[uniqueRanks[j]]);
      }
      return { rank: HandRank.STRAIGHT, value: 4000000 + uniqueRanks[i] * 10000, cards: straightCards };
    }
  }
  // A-5 straight
  if (seen[14] && seen[2] && seen[3] && seen[4] && seen[5]) {
    return { rank: HandRank.STRAIGHT, value: 4000000 + 1, cards: [seen[5], seen[4], seen[3], seen[2], seen[14]] };
  }
  return null;
}

function checkThreeOfAKind(cards) {
  var groups = {};
  for (var i = 0; i < cards.length; i++) {
    var rv = cards[i].rank.value;
    if (!groups[rv]) groups[rv] = [];
    groups[rv].push(cards[i]);
  }
  var bestThree = null;
  for (var rv in groups) {
    if (groups[rv].length >= 3) {
      if (!bestThree || parseInt(rv) > bestThree.rank) {
        bestThree = { rank: parseInt(rv), cards: groups[rv].slice(0, 3) };
      }
    }
  }
  if (bestThree) {
    var kickers = cards.filter(function (c) { return c.rank.value !== bestThree.rank; }).sort(function (a, b) { return b.rank.value - a.rank.value; }).slice(0, 2);
    var value = 3000000 + bestThree.rank * 10000 + (kickers[0] ? kickers[0].rank.value : 0) * 100 + (kickers[1] ? kickers[1].rank.value : 0);
    return { rank: HandRank.THREE_OF_A_KIND, value: value, cards: bestThree.cards.concat(kickers) };
  }
  return null;
}

function checkTwoPair(cards) {
  var groups = {};
  for (var i = 0; i < cards.length; i++) {
    var rv = cards[i].rank.value;
    if (!groups[rv]) groups[rv] = [];
    groups[rv].push(cards[i]);
  }
  var pairs = [];
  for (var rv in groups) {
    if (groups[rv].length >= 2) {
      pairs.push({ rank: parseInt(rv), cards: groups[rv].slice(0, 2) });
    }
  }
  pairs.sort(function (a, b) { return b.rank - a.rank; });
  if (pairs.length >= 2) {
    var kicker = cards.filter(function (c) { return c.rank.value !== pairs[0].rank && c.rank.value !== pairs[1].rank; }).sort(function (a, b) { return b.rank.value - a.rank.value; })[0];
    var value = 2000000 + pairs[0].rank * 10000 + pairs[1].rank * 100 + (kicker ? kicker.rank.value : 0);
    return { rank: HandRank.TWO_PAIR, value: value, cards: pairs[0].cards.concat(pairs[1].cards).concat(kicker ? [kicker] : []) };
  }
  return null;
}

function checkOnePair(cards) {
  var groups = {};
  for (var i = 0; i < cards.length; i++) {
    var rv = cards[i].rank.value;
    if (!groups[rv]) groups[rv] = [];
    groups[rv].push(cards[i]);
  }
  var bestPair = null;
  for (var rv in groups) {
    if (groups[rv].length >= 2) {
      if (!bestPair || parseInt(rv) > bestPair.rank) {
        bestPair = { rank: parseInt(rv), cards: groups[rv].slice(0, 2) };
      }
    }
  }
  if (bestPair) {
    var kickers = cards.filter(function (c) { return c.rank.value !== bestPair.rank; }).sort(function (a, b) { return b.rank.value - a.rank.value; }).slice(0, 3);
    var value = 1000000 + bestPair.rank * 100000;
    return { rank: HandRank.ONE_PAIR, value: value, cards: bestPair.cards.concat(kickers) };
  }
  return null;
}

module.exports = {
  HandRank: HandRank,
  evaluateHand: evaluateHand
};
