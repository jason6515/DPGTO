// rangeChart.js
// GTO 手牌范围数据生成器
// 提供 13x13 手牌矩阵、各位置/场景的范围数据、动作分类与百分比计算
// 纯策略教学工具，所有范围为 GTO 近似值

// 牌点（从大到小），索引 0..12 对应 A..2
var RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];

// 动作类型
var Action = {
  FOLD: 'fold',
  CALL: 'call',
  RAISE: 'raise',
  THREE_BET: '3bet',
  ALL_IN: 'allin'
};

// 场景类型
var Scenario = {
  OPEN_RAISE: 'open_raise',
  FACING_3BET: 'facing_3bet',
  FACING_4BET: 'facing_4bet'
};

// ============================================
// 手牌工具函数
// ============================================

// 根据 row/col 计算单元格的手牌字符串
// row/col 为 0..12，对应 RANKS 顺序（A 在前）
function getHandAt(row, col) {
  var r = RANKS[row];
  var c = RANKS[col];
  if (row === col) {
    // 对角线：口袋对子
    return r + c;
  } else if (row < col) {
    // 右上三角：同花手牌（row 牌点更高，写在前面）
    return r + c + 's';
  } else {
    // 左下三角：非同花手牌（col 牌点更高，写在前面）
    return c + r + 'o';
  }
}

// 计算手牌的组合数：对子 6、同花 4、非同花 12
function getCombos(hand) {
  if (!hand || hand.length < 2) return 0;
  if (hand.length === 2) return 6;            // 口袋对子
  var suffix = hand.charAt(2);
  if (suffix === 's') return 4;               // 同花
  if (suffix === 'o') return 12;              // 非同花
  return 0;
}

// 牌点字符转索引（A=0, K=1, ... 2=12）
function rankIndex(ch) {
  return RANKS.indexOf(ch);
}

// ============================================
// 范围字符串解析
// 支持: "AA"、"AA+"、"ATs+"、"KTs+"、"QJs"、"55-99"、"A2s-A5s"
// ============================================

// 解析单段范围表达式，返回手牌字符串数组
function parseSegment(seg) {
  seg = seg.trim();
  var result = [];

  // 加号扩展：XX+ / XYs+ / XYo+
  if (seg.charAt(seg.length - 1) === '+') {
    var base = seg.slice(0, -1);
    if (base.length === 2) {
      // 口袋对子 XX+：从该对子扩展到 AA
      var idx = rankIndex(base.charAt(0));
      for (var i = idx; i >= 0; i--) {
        result.push(RANKS[i] + RANKS[i]);
      }
    } else if (base.length === 3) {
      // XYs+ / XYo+：固定高牌 X，低牌从 Y 上升到仅低于 X
      var highIdx = rankIndex(base.charAt(0));
      var lowIdx = rankIndex(base.charAt(1));
      var suffix = base.charAt(2);
      for (var j = lowIdx; j > highIdx; j--) {
        result.push(RANKS[highIdx] + RANKS[j] + suffix);
      }
    }
    return result;
  }

  // 区间扩展：XX-YY / XYs-XZs / XYo-XZo
  var dashIdx = seg.indexOf('-');
  if (dashIdx > 0) {
    var start = seg.slice(0, dashIdx).trim();
    var end = seg.slice(dashIdx + 1).trim();

    if (start.length === 2 && end.length === 2) {
      // 口袋对子区间
      var sIdx = rankIndex(start.charAt(0));
      var eIdx = rankIndex(end.charAt(0));
      var lo = Math.min(sIdx, eIdx);
      var hi = Math.max(sIdx, eIdx);
      for (var k = hi; k >= lo; k--) {
        result.push(RANKS[k] + RANKS[k]);
      }
    } else if (start.length === 3 && end.length === 3) {
      // 同花/非同花区间：固定高牌，低牌从 start 到 end
      var high = start.charAt(0);
      var suffix2 = start.charAt(2);
      var sLow = rankIndex(start.charAt(1));
      var eLow = rankIndex(end.charAt(1));
      var lo2 = Math.min(sLow, eLow);
      var hi2 = Math.max(sLow, eLow);
      for (var m = hi2; m >= lo2; m--) {
        result.push(high + RANKS[m] + suffix2);
      }
    }
    return result;
  }

  // 单个手牌
  result.push(seg);
  return result;
}

// 解析整条范围字符串（逗号分隔），返回 Set 形式的手牌集合
function parseRangeString(str) {
  var set = {};
  if (!str) return set;
  var parts = str.split(',');
  for (var i = 0; i < parts.length; i++) {
    var seg = parts[i].trim();
    if (!seg) continue;
    var hands = parseSegment(seg);
    for (var j = 0; j < hands.length; j++) {
      set[hands[j]] = true;
    }
  }
  return set;
}

// ============================================
// 范围数据定义
// 每个场景按位置定义优先级列表（先匹配先生效，未匹配默认 fold）
// ============================================

var RANGE_DEFINITIONS = {
  // 开牌加注场景
  open_raise: {
    UTG: [
      { action: Action.RAISE, range: '88+, ATs+, KTs+, QJs, AJo+, KQo' }
    ],
    MP: [
      { action: Action.RAISE, range: '77+, A9s+, KTs+, QTs+, JTs, ATo+, KJo+' }
    ],
    CO: [
      { action: Action.RAISE, range: '55+, A7s+, K9s+, Q9s+, J9s+, T9s, A9o+, KTo+, QJo+' }
    ],
    BTN: [
      { action: Action.RAISE, range: '22+, A2s+, K5s+, Q7s+, J7s+, T7s+, 97s+, A2o+, K8o+, Q9o+, J9o+' }
    ],
    SB: [
      { action: Action.RAISE, range: '22+, A2s+, K6s+, Q8s+, J7s+, T7s+, 97s+, A2o+, K9o+, Q9o+, J9o+' }
    ],
    BB: [
      // 大盲注位：加注范围（隔离加注）+ 跟注防御范围
      { action: Action.RAISE, range: '99+, ATs+, KTs+, QTs+, JTs, T9s, ATo+, KJo+, QJo' },
      { action: Action.CALL, range: '22+, A2s+, K2s+, Q2s+, J2s+, T2s+, 95s+, 84s+, 74s+, 64s+, 53s+, 43s, A2o+, K2o+, Q2o+, J2o+, T2o+, 95o+, 85o+, 75o+, 64o+, 54o' }
    ]
  },

  // 面对 3-bet 场景（自己开牌后遭遇 3-bet）
  facing_3bet: {
    UTG: [
      { action: Action.ALL_IN, range: 'AA, KK' },
      { action: Action.THREE_BET, range: 'QQ, AKs, AKo, AQs, JJ' },
      { action: Action.CALL, range: 'TT, 99, 88, AJs, KQs, KJs, ATs, QJs' }
    ],
    MP: [
      { action: Action.ALL_IN, range: 'AA, KK' },
      { action: Action.THREE_BET, range: 'QQ, AKs, AKo, AQs, JJ, A5s' },
      { action: Action.CALL, range: 'TT, 99, 88, 77, AJs, ATs, KQs, KJs, QJs, JTs, AJo, KJo' }
    ],
    CO: [
      { action: Action.ALL_IN, range: 'AA, KK' },
      { action: Action.THREE_BET, range: 'QQ, AKs, AKo, AQs, JJ, A5s, A4s' },
      { action: Action.CALL, range: 'TT, 99, 88, 77, 66, 55, AJs, ATs, A9s, KQs, KJs, KTs, QJs, QTs, JTs, T9s, AJo, KJo' }
    ],
    BTN: [
      { action: Action.ALL_IN, range: 'AA, KK' },
      { action: Action.THREE_BET, range: 'QQ, AKs, AKo, AQs, JJ, TT, A5s, A4s, A3s, KQs' },
      { action: Action.CALL, range: '99, 88, 77, 66, 55, 44, 33, 22, AJs, ATs, A9s, A8s, A7s, A6s, A2s, KJs, KTs, K9s, QJs, QTs, Q9s, JTs, J9s, T9s, 98s, 87s, 76s, 65s, 54s, AJo, ATo, A9o, KJo, KTo, QJo' }
    ],
    SB: [
      { action: Action.ALL_IN, range: 'AA, KK' },
      { action: Action.THREE_BET, range: 'QQ, AKs, AKo, AQs, JJ, A5s, A4s' },
      { action: Action.CALL, range: 'TT, 99, 88, 77, 66, 55, AJs, ATs, A9s, KQs, KJs, KTs, QJs, QTs, JTs, T9s, AJo, KJo, KTo' }
    ],
    BB: [
      { action: Action.ALL_IN, range: 'AA, KK' },
      { action: Action.THREE_BET, range: 'QQ, AKs, AKo, AQs, JJ, A5s' },
      { action: Action.CALL, range: 'TT, 99, 88, 77, 66, 55, 44, 33, 22, AJs, ATs, A9s, A8s, A7s, KQs, KJs, KTs, QJs, QTs, JTs, T9s, 98s, 87s, 76s, 65s, 54s, AJo, ATo, KJo, KTo, QJo' }
    ]
  },

  // 面对 4-bet 场景（自己 3-bet 后遭遇 4-bet）
  facing_4bet: {
    UTG: [
      { action: Action.ALL_IN, range: 'AA, KK, QQ, AKs, AKo' },
      { action: Action.CALL, range: 'JJ, AQs, TT' }
    ],
    MP: [
      { action: Action.ALL_IN, range: 'AA, KK, QQ, AKs, AKo' },
      { action: Action.CALL, range: 'JJ, AQs, TT, AQo, A5s' }
    ],
    CO: [
      { action: Action.ALL_IN, range: 'AA, KK, QQ, AKs, AKo, A5s' },
      { action: Action.CALL, range: 'JJ, AQs, TT, AQo, A4s' }
    ],
    BTN: [
      { action: Action.ALL_IN, range: 'AA, KK, QQ, AKs, AKo, A5s, A4s' },
      { action: Action.CALL, range: 'JJ, AQs, TT, AQo, 99, 88' }
    ],
    SB: [
      { action: Action.ALL_IN, range: 'AA, KK, QQ, AKs, AKo, A5s' },
      { action: Action.CALL, range: 'JJ, AQs, TT, AQo' }
    ],
    BB: [
      { action: Action.ALL_IN, range: 'AA, KK, QQ, AKs, AKo' },
      { action: Action.CALL, range: 'JJ, AQs, TT, AQo, A5s' }
    ]
  }
};

// ============================================
// 矩阵与范围构建
// ============================================

// 生成 13x13 手牌矩阵的单元格信息（不含动作）
function buildMatrixSkeleton() {
  var matrix = [];
  for (var r = 0; r < 13; r++) {
    var row = [];
    for (var c = 0; c < 13; c++) {
      var hand = getHandAt(r, c);
      row.push({
        hand: hand,
        row: r,
        col: c,
        combos: getCombos(hand),
        action: Action.FOLD
      });
    }
    matrix.push(row);
  }
  return matrix;
}

// 根据位置与场景生成带动作的 13x13 矩阵
// 返回 { matrix, actionMap }
function buildRangeMatrix(position, scenario) {
  var matrix = buildMatrixSkeleton();
  var defs = RANGE_DEFINITIONS[scenario] && RANGE_DEFINITIONS[scenario][position];
  var actionMap = {}; // 手牌 -> 动作

  if (defs) {
    // 预解析每条规则为集合
    var parsedRules = [];
    for (var i = 0; i < defs.length; i++) {
      parsedRules.push({
        action: defs[i].action,
        set: parseRangeString(defs[i].range)
      });
    }
    // 先匹配先生效（高优先级在前）
    for (var r = 0; r < 13; r++) {
      for (var c = 0; c < 13; c++) {
        var cell = matrix[r][c];
        var assigned = Action.FOLD;
        for (var k = 0; k < parsedRules.length; k++) {
          if (parsedRules[k].set[cell.hand]) {
            assigned = parsedRules[k].action;
            break;
          }
        }
        cell.action = assigned;
        actionMap[cell.hand] = assigned;
      }
    }
  } else {
    // 无定义：全部 fold
    for (var r2 = 0; r2 < 13; r2++) {
      for (var c2 = 0; c2 < 13; c2++) {
        actionMap[matrix[r2][c2].hand] = Action.FOLD;
      }
    }
  }

  return { matrix: matrix, actionMap: actionMap };
}

// 计算范围百分比（非 fold 手牌的组合数 / 1326）
function calcRangePercent(actionMap) {
  var total = 1326;
  var included = 0;
  for (var hand in actionMap) {
    if (actionMap[hand] !== Action.FOLD) {
      included += getCombos(hand);
    }
  }
  return Math.round((included / total) * 1000) / 10;
}

// 统计各动作的手牌数与组合数
function calcActionStats(actionMap) {
  var stats = {};
  stats[Action.FOLD] = { hands: 0, combos: 0 };
  stats[Action.CALL] = { hands: 0, combos: 0 };
  stats[Action.RAISE] = { hands: 0, combos: 0 };
  stats[Action.THREE_BET] = { hands: 0, combos: 0 };
  stats[Action.ALL_IN] = { hands: 0, combos: 0 };
  for (var hand in actionMap) {
    var act = actionMap[hand];
    var cb = getCombos(hand);
    stats[act].hands += 1;
    stats[act].combos += cb;
  }
  return stats;
}

// ============================================
// 导出
// ============================================
module.exports = {
  RANKS: RANKS,
  Action: Action,
  Scenario: Scenario,
  getHandAt: getHandAt,
  getCombos: getCombos,
  parseRangeString: parseRangeString,
  buildRangeMatrix: buildRangeMatrix,
  calcRangePercent: calcRangePercent,
  calcActionStats: calcActionStats
};
