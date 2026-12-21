// aiStyles.js
// AI 陪练对手「人格 / 风格」参数表与策略频率偏置
//
// 设计原则：
//   不修改 gtoEngine 的求解结果，只在 GTO 混合策略之上做「频率再分配」，
//   因此 AI 仍然只在合法动作里选择，只是各动作的采样概率不同。
//
// 参数含义（对应真实扑克里的经典玩家画像）：
//   vpip / pfr      — 入池率 / 翻前加注率（百分比，仅用于界面展示与新手理解）
//   offRangeFold    — 翻前手牌不在 GTO 开牌范围、且面对加注时的弃牌率（越低越"松"）
//   looseOpen       — 垃圾牌主动开牌的概率（松型人格的来源）
//   aggr            — 下注 / 加注 / 全下等激进动作的权重系数（越高越"凶"）
//   foldBias        — 弃牌权重系数（越高越容易弃牌，弱型 / 岩石型更高）
//   callBias        — 跟注 / 过牌的权重系数（越高越被动）
//   bluff           — 弱牌（权益不足）时激进权重的放大系数（越高越爱诈唬）
//   stationCall     — 本该弃牌时改成跟注的概率（跟注站特征）
//   size            — 下注 / 加注尺度系数（浪型偏大，紧弱偏小）

var STYLES = {
  // 紧凶 TAG：只玩强牌，一旦入池就高频施压 —— 最接近 GTO 的标准打法
  tag: {
    key: 'tag',
    shortKey: 'style_short_tag',
    nameKey: 'style_tag',
    descKey: 'style_tag_desc',
    vpip: 23, pfr: 19,
    aggr: 1.45,
    foldBias: 1.10,
    callBias: 0.90,
    bluff: 1.20,
    size: 1.00,
    offRangeFold: 0.85,
    looseOpen: 0.06,
    stationCall: 0.04
  },
  // 松凶 LAG：入池宽 + 高频施压，靠压迫和诈唬赢钱
  lag: {
    key: 'lag',
    shortKey: 'style_short_lag',
    nameKey: 'style_lag',
    descKey: 'style_lag_desc',
    vpip: 40, pfr: 32,
    aggr: 1.70,
    foldBias: 0.85,
    callBias: 1.05,
    bluff: 1.80,
    size: 1.05,
    offRangeFold: 0.45,
    looseOpen: 0.22,
    stationCall: 0.12
  },
  // 紧弱 TP：牌紧但打得被动，多跟注少加注，被压就弃
  tp: {
    key: 'tp',
    shortKey: 'style_short_tp',
    nameKey: 'style_tp',
    descKey: 'style_tp_desc',
    vpip: 18, pfr: 9,
    aggr: 0.55,
    foldBias: 1.35,
    callBias: 1.00,
    bluff: 0.45,
    size: 0.80,
    offRangeFold: 0.95,
    looseOpen: 0.02,
    stationCall: 0.06
  },
  // 松弱 LP：入池很宽、几乎不加注 —— 典型跟注站
  lp: {
    key: 'lp',
    shortKey: 'style_short_lp',
    nameKey: 'style_lp',
    descKey: 'style_lp_desc',
    vpip: 46, pfr: 8,
    aggr: 0.40,
    foldBias: 0.55,
    callBias: 1.55,
    bluff: 0.35,
    size: 0.75,
    offRangeFold: 0.18,
    looseOpen: 0.38,
    stationCall: 0.35
  },
  // 浪型 Maniac：几乎每手都玩，疯狂加注，波动极大
  maniac: {
    key: 'maniac',
    shortKey: 'style_short_maniac',
    nameKey: 'style_maniac',
    descKey: 'style_maniac_desc',
    vpip: 62, pfr: 48,
    aggr: 2.30,
    foldBias: 0.40,
    callBias: 1.10,
    bluff: 2.40,
    size: 1.25,
    offRangeFold: 0.08,
    looseOpen: 0.60,
    stationCall: 0.25
  },
  // 岩石 Nit：极度谨慎，只玩顶级牌，长期等待
  nit: {
    key: 'nit',
    shortKey: 'style_short_nit',
    nameKey: 'style_nit',
    descKey: 'style_nit_desc',
    vpip: 12, pfr: 9,
    aggr: 0.75,
    foldBias: 1.60,
    callBias: 0.65,
    bluff: 0.25,
    size: 0.90,
    offRangeFold: 0.98,
    looseOpen: 0.00,
    stationCall: 0.02
  }
};

// 分配顺序（一桌尽量混搭，保证每种人格都能遇到）
var ORDER = ['tag', 'lag', 'tp', 'lp', 'maniac', 'nit'];

function get(key) {
  return STYLES[key] || STYLES.tag;
}

function list() {
  var out = [];
  for (var i = 0; i < ORDER.length; i++) out.push(STYLES[ORDER[i]]);
  return out;
}

function shuffle(arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
  return arr;
}

// 给 count 个 AI 座位分配风格：
// 先保证把 6 种人格各放一个（count >= 6 时），剩余座位从全部人格里随机补
function assign(count) {
  var n = Math.max(0, count | 0);
  var bag = shuffle(ORDER.slice());
  var out = bag.slice(0, Math.min(n, bag.length));
  if (out.length < n) {
    var extra = shuffle(ORDER.slice());
    for (var i = 0; out.length < n; i++) out.push(extra[i % extra.length]);
  }
  return out;
}

// 是否激进动作
function isAggressive(move) {
  if (!move) return false;
  if (move === '3bet' || move === '4bet' || move === '5bet' || move === 'all_in') return true;
  if (move.indexOf('bet') === 0) return true;   // bet / bet33 / bet50 / bet75 / bet100
  if (move.indexOf('raise') === 0) return true; // raise / raise20 / raise25
  return false;
}

// 依据风格对 GTO 混合策略做频率重分配，返回归一化后的新策略数组
// ctx: { weak: 权益低于所需胜率, strong: 权益明显领先, facingBet: 是否面对下注 }
function weightStrategies(strategies, style, ctx) {
  if (!strategies || !strategies.length) return strategies;
  var s = style || STYLES.tag;
  var c = ctx || {};
  var out = [];
  var total = 0;
  for (var i = 0; i < strategies.length; i++) {
    var item = strategies[i];
    var w = item.freq || 0;
    if (w <= 0) w = 0.0001;
    if (isAggressive(item.move)) {
      w *= s.aggr;
      // 弱牌：越凶的人格越倾向于诈唬施压
      if (c.weak) w *= (0.55 + s.bluff * 0.60);
      // 强牌：越凶的人格越倾向于价值下注拿满价值
      if (c.strong) w *= (0.85 + s.aggr * 0.28);
    } else if (item.move === 'fold') {
      w *= s.foldBias;
      // 弱牌时，诈唬型人格反而更不愿意弃牌（想继续施压）
      if (c.weak) w *= Math.max(0.25, 1.25 - s.bluff * 0.35);
    } else {
      // call / check / limp
      w *= s.callBias;
    }
    out.push({ move: item.move, freq: w, ev: item.ev, descriptionKey: item.descriptionKey });
    total += w;
  }
  if (total <= 0) return strategies;
  for (var j = 0; j < out.length; j++) out[j].freq = out[j].freq / total;
  return out;
}

module.exports = {
  STYLES: STYLES,
  ORDER: ORDER,
  get: get,
  list: list,
  assign: assign,
  isAggressive: isAggressive,
  weightStrategies: weightStrategies
};
