// tools.js
// 策略工具：GTO 计算器（跟注EV / 单挑胜率 / 位置范围）+ 保险计算器
// 纯策略教学工具，所有计分为虚拟计分单位
//
// 2026-11 重构要点：
// 1. 修复 Outs 胶囊点击取错事件字段（原读 e.detail.value 得到 NaN，导致选择无效）
// 2. 三个计算器改为「输入即算」（防抖），结果不会与输入脱节
// 3. 跟注 EV 公式统一为 EV = p × (底池 + 2×下注 + 隐含) − 下注，与所需胜率自洽
// 4. 选牌改为页面内底部弹层（点数→花色两次点击，已用牌禁用），不再弹系统 picker
// 5. 位置策略新增 13×13 范围矩阵可视化
// 6. 定时器统一在 onHide / onUnload 清理

var localization = require('../../utils/localization');
var handEvaluator = require('../../utils/handEvaluator');
var pokerModels = require('../../utils/pokerModels');
var gtoEngine = require('../../utils/gtoEngine');
var rangeChart = require('../../utils/rangeChart');

var RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];
var SUITS = ['♠', '♥', '♦', '♣'];      // 与 pokerModels.SUITS 顺序无关，仅作展示与索引
var SUIT_SYMBOLS = { '♠': 0, '♥': 1, '♦': 2, '♣': 3 };
// 蒙特卡洛迭代数：5000 次已足够让单挑胜率收敛到 ±1% 以内，
// 且相比 20000 次减少 4 倍主线程阻塞（选牌/首屏不再卡顿）。
var MONTE_CARLO_ITERS = 5000;

var RANK_VALUE = { A: 14, K: 13, Q: 12, J: 11, T: 10, '9': 9, '8': 8, '7': 7, '6': 6, '5': 5, '4': 4, '3': 3, '2': 2 };
var SUIT_MODEL = { '♠': pokerModels.SUITS.SPADES, '♥': pokerModels.SUITS.HEARTS, '♦': pokerModels.SUITS.DIAMONDS, '♣': pokerModels.SUITS.CLUBS };

// 格式化本地化字符串：fmt('key', [v0, v1, ...]) -> L('key') 中的 {0},{1}... 替换为实参
function fmt(key, args) {
  var s = localization.getString(key);
  if (!args || args.length === 0) return s;
  for (var i = 0; i < args.length; i++) {
    s = s.split('{' + i + '}').join(args[i]);
  }
  return s;
}

function cardFromIndex(r, s) {
  return {
    rank: { display: RANKS[r], value: RANK_VALUE[RANKS[r]] },
    suit: SUIT_MODEL[SUITS[s]]
  };
}

function cardKey(c) {
  return c.rank.display + c.suit.code;
}

// 逐张比较两手 7 张牌（含踢脚），返回 1/0/-1
function compareHands(h1, h2) {
  var r1 = handEvaluator.evaluateHand(h1);
  var r2 = handEvaluator.evaluateHand(h2);
  if (r1.rank.ordinal !== r2.rank.ordinal) return r1.rank.ordinal > r2.rank.ordinal ? 1 : -1;
  if (r1.value !== r2.value) return r1.value > r2.value ? 1 : -1;
  var c1 = r1.cards || [];
  var c2 = r2.cards || [];
  for (var i = 0; i < c1.length; i++) {
    if (!c2[i]) break;
    if (c1[i].rank.value !== c2[i].rank.value) return c1[i].rank.value > c2[i].rank.value ? 1 : -1;
  }
  return 0;
}

// 构建排除已用牌的剩余牌堆
function buildRemainingDeck(usedCards) {
  var deck = [];
  for (var si = 0; si < SUITS.length; si++) {
    for (var ri = 0; ri < RANKS.length; ri++) {
      deck.push(cardFromIndex(ri, si));
    }
  }
  var used = {};
  for (var i = 0; i < usedCards.length; i++) used[cardKey(usedCards[i])] = true;
  return deck.filter(function (c) { return !used[cardKey(c)]; });
}

// 精确枚举（公共牌 >= 3 张）
function exactEquity(myCards, oppCards, board) {
  var remaining = buildRemainingDeck(myCards.concat(oppCards).concat(board));
  var need = 5 - board.length;
  var win = 0, tie = 0, total = 0;
  var i, j;

  function judge(b7) {
    var c = compareHands(myCards.concat(b7), oppCards.concat(b7));
    if (c > 0) win++;
    else if (c === 0) tie++;
    total++;
  }

  if (need === 0) {
    judge(board);
  } else if (need === 1) {
    for (i = 0; i < remaining.length; i++) judge(board.concat([remaining[i]]));
  } else if (need === 2) {
    for (i = 0; i < remaining.length; i++) {
      for (j = i + 1; j < remaining.length; j++) {
        judge(board.concat([remaining[i], remaining[j]]));
      }
    }
  }
  var winP = win / total * 100;
  var tieP = tie / total * 100;
  return { win: winP, tie: tieP, lose: 100 - winP - tieP };
}

// 蒙特卡洛模拟（公共牌 < 3 张）
// 关键：b 必须是 board 的独立副本，不能引用原数组，否则 push 会污染 board 并导致数组无限增长。
// 每次迭代仅对补牌区间做局部洗牌（Fisher-Yates），避免整副牌 O(n) 洗牌。
function monteCarloEquity(myCards, oppCards, board, iterations) {
  var remaining = buildRemainingDeck(myCards.concat(oppCards).concat(board));
  var need = 5 - board.length;
  var win = 0, tie = 0;
  var n = remaining.length;
  for (var it = 0; it < iterations; it++) {
    // 仅洗前 need 个位置就够：随机抽取 need 张补牌
    for (var k = 0; k < need; k++) {
      var j = k + Math.floor(Math.random() * (n - k));
      var tmp = remaining[k]; remaining[k] = remaining[j]; remaining[j] = tmp;
    }
    var b = board.slice();
    for (var k2 = 0; k2 < need; k2++) b.push(remaining[k2]);
    var cmp = compareHands(myCards.concat(b), oppCards.concat(b));
    if (cmp > 0) win++;
    else if (cmp === 0) tie++;
  }
  var winP = win / iterations * 100;
  var tieP = tie / iterations * 100;
  return { win: winP, tie: tieP, lose: 100 - winP - tieP };
}

function computeEquity(myCards, oppCards, board) {
  if (board.length >= 3) return exactEquity(myCards, oppCards, board);
  return monteCarloEquity(myCards, oppCards, board, MONTE_CARLO_ITERS);
}

// 金额显示：保留两位，正数带 +
function signed(v) {
  var s = v.toFixed(2);
  return v > 0 ? '+' + s : s;
}

function clamp(v, min, max) {
  return Math.min(Math.max(v, min), max);
}

Page({
  data: {
    activeTab: 'gto',
    gtoSubTab: 'callEv',

    // 选项
    rankOptions: RANKS,
    suitOptions: SUITS,
    phaseOptions: [],
    outsOptions: [],
    payoutOptions: ['50%', '60%', '70%', '80%'],

    // 跟注 EV
    potInput: '100',
    betInput: '50',
    impliedInput: '',
    outsIndex: 2,
    outsCustomInput: '8',
    phaseIndex: 0,
    evResult: null,
    evHint: '',

    // 单挑胜率（r = 点数索引 0..12，s = 花色索引 0..3）
    myCards: [{ r: 0, s: 0 }, { r: 1, s: 1 }],
    oppCards: [{ r: 2, s: 2 }, { r: 3, s: 3 }],
    boardCards: [],
    equityResult: null,
    equityHint: '',

    // 选牌弹层
    pickerOpen: false,
    pickerTarget: '',   // my | opp | board
    pickerIndex: -1,
    pickerTitle: '',
    pickerRank: -1,
    pickerSuit: -1,

    // 保险
    insPot: '100',
    insEquity: 60,
    insMode: 'outs',
    insStageIndex: 0,
    insOutsInput: '9',
    payoutIndex: 1,
    coverOptions: ['100%', '50%'],
    coverIndex: 0,
    insResult: null,
    insHint: '',

    // 位置策略
    posOptions: ['UTG', 'MP', 'CO', 'BTN', 'SB', 'BB'],
    posSceneOptions: [],
    posIndex: 0,
    posSceneIndex: 0,
    posSummary: [],
    posResult: null,
    rangeMatrix: [],

    // 折叠态
    showHowto: '',
    showProcess: '',

    texts: {}
  },

  /* ================= 生命周期 ================= */

  onShow: function () {
    this.loadTextsIfChanged();
    wx.setNavigationBarTitle({ title: localization.getString('tools_title') });
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().sync(3);
    }
  },

  // 语言未变化时跳过 texts 重建（loadTexts 里还连带 rebuild 位置汇总/范围矩阵/重算三个计算器，开销较大）
  loadTextsIfChanged: function () {
    var lang = localization.getCurrentLanguage();
    if (this._lang === lang && this.data.texts && this.data.texts.tools_title) return;
    this._lang = lang;
    this.loadTexts();
  },

  onHide: function () {
    this.clearTimers();
    // 切 tab 时把选牌弹层收起，避免回来时弹层仍挂在页面上
    if (this.data.pickerOpen) this.setData({ pickerOpen: false });
  },

  onUnload: function () {
    this.clearTimers();
  },

  // 防抖定时器统一销毁，避免反复进出页面后内存增长
  clearTimers: function () {
    ['_evTimer', '_eqTimer', '_insTimer'].forEach(function (k) {
      if (this[k]) {
        clearTimeout(this[k]);
        this[k] = null;
      }
    }, this);
  },

  loadTexts: function () {
    var L = localization.getString;
    this.setData({
      outsOptions: [
        { label: L('draw_straight4'), value: 4 },
        { label: L('draw_double_gut'), value: 6 },
        { label: L('draw_open_ended'), value: 8 },
        { label: L('draw_flush'), value: 9 },
        { label: L('draw_flush_straight'), value: 15 },
        { label: L('outs_custom'), value: 0 }
      ],
      phaseOptions: [L('ev_phase_flop'), L('ev_phase_turn')],
      posSceneOptions: [L('pos_open'), L('pos_vs3bet'), L('pos_vs4bet'), L('pos_bb_def')],
      texts: {
        tools_title: L('tools_title'),
        tools_subtitle: L('tools_subtitle'),
        tab_gto: L('tab_gto'),
        tab_insurance: L('tab_insurance'),

        live_hint: L('tools_live_hint'),
        group_input: L('tools_group_input'),
        group_result: L('tools_group_result'),
        reset: L('tools_reset'),

        // 使用说明（此前缺失，导致折叠标题空白）
        howto_title: L('howto_title'),
        howto_call_ev: L('howto_call_ev'),
        howto_equity: L('howto_equity'),
        howto_insurance: L('howto_insurance'),
        calc_process: L('calc_process'),

        gto_call_ev: L('gto_call_ev'),
        gto_equity: L('gto_equity'),
        gto_pot: L('gto_pot'),
        gto_bet: L('gto_bet'),
        gto_outs: L('gto_outs'),
        gto_pot_odds: L('gto_pot_odds'),
        pot_odds_ratio: L('tools_pot_odds_ratio'),
        gto_need_equity: L('gto_need_equity'),
        gto_real_equity: L('gto_real_equity'),
        gto_ev: L('gto_ev'),
        gto_ev_positive: L('gto_ev_positive'),
        gto_ev_negative: L('gto_ev_negative'),
        gto_ev_break: L('gto_ev_break'),
        ev_pot_label: L('tools_ev_pot_label'),
        ev_bet_label: L('tools_ev_bet_label'),
        ev_implied_label: L('tools_ev_implied_label'),
        ev_implied_hint: L('tools_ev_implied_hint'),
        quick_bet: L('tools_quick_bet'),
        quick_half: L('tools_quick_half'),
        quick_two_thirds: L('tools_quick_two_thirds'),
        quick_full: L('tools_quick_full'),
        range_share: L('tools_range_share'),
        empty_ev: L('tools_empty_ev'),
        cmp: L('tools_cmp'),

        your_hand: L('your_hand'),
        opp_hand: L('opp_hand'),
        board_cards: L('board_cards'),
        add_board: L('add_board'),
        clear_board: L('tools_clear_board'),
        pick_hint: L('tools_pick_hint'),
        pick_my: L('tools_pick_my'),
        pick_opp: L('tools_pick_opp'),
        pick_board: L('tools_pick_board'),
        equity_dist: L('tools_equity_dist'),
        empty_equity: L('tools_empty_equity'),

        calc: L('calc'),
        win: L('win'),
        tie: L('tie'),
        lose: L('lose'),
        sim_note: L('sim_note'),

        ins_pot: L('ins_pot'),
        ins_equity: L('ins_equity'),
        ins_payout_ratio: L('ins_payout_ratio'),
        ins_premium: L('ins_premium'),
        ins_premium_actual: L('ins_premium_actual'),
        ins_payout: L('ins_payout'),
        ins_ev_no: L('ins_ev_no'),
        ins_ev_yes: L('ins_ev_yes'),
        ins_advice: L('ins_advice'),
        ins_mode: L('ins_mode'),
        ins_mode_outs: L('ins_mode_outs'),
        ins_mode_manual: L('ins_mode_manual'),
        ins_outs: L('ins_outs'),
        ins_opp_outs: L('ins_opp_outs'),
        ins_cover: L('ins_cover'),
        ins_insured: L('ins_insured'),
        ins_bust_prob: L('ins_bust_prob'),
        bust_turn: L('bust_turn'),
        bust_river: L('bust_river'),
        empty_ins: L('tools_empty_ins'),

        stage: L('stage'),
        cards_unit: L('cards_unit'),
        virtual_note: L('virtual_note'),

        // 位置策略
        gto_position: L('gto_position'),
        pos_open: L('pos_open'),
        open_range: L('open_range'),
        range_3bet: L('range_3bet'),
        range_4bet: L('range_4bet'),
        standard_line: L('standard_line'),
        pos_advice: L('pos_advice'),
        hands_total: L('hands_total'),
        early: L('early'),
        middle: L('middle'),
        late: L('late'),
        blinds: L('blinds'),
        position: L('position'),
        range_matrix: L('tools_range_matrix'),
        range_in: L('tools_range_in'),
        range_out: L('tools_range_out'),
        range_tip: L('tools_range_tip')
      }
    });

    this.buildPosSummary();
    this.buildPositionStrategy();
    // 首屏即给出结果，避免用户误以为页面为空
    this.recalcEV();
    this.scheduleEquity();
    this.recalcInsurance();
  },

  /* ================= Tab 切换 ================= */

  onTabTap: function (e) {
    this.setData({ activeTab: e.currentTarget.dataset.tab });
  },

  onGtoSubTap: function (e) {
    var sub = e.currentTarget.dataset.sub;
    this.setData({ gtoSubTab: sub });
    if (sub === 'position') this.buildPositionStrategy();
  },

  onHowtoTap: function (e) {
    var key = e.currentTarget.dataset.key;
    this.setData({ showHowto: this.data.showHowto === key ? '' : key });
  },

  onProcessToggle: function (e) {
    var key = e.currentTarget.dataset.key;
    this.setData({ showProcess: this.data.showProcess === key ? '' : key });
  },

  /* ================= 跟注 EV（实时） ================= */

  onPotInput: function (e) {
    this.setData({ potInput: e.detail.value });
    this.scheduleEV();
  },

  onBetInput: function (e) {
    this.setData({ betInput: e.detail.value });
    this.scheduleEV();
  },

  onImpliedInput: function (e) {
    this.setData({ impliedInput: e.detail.value });
    this.scheduleEV();
  },

  onOutsTap: function (e) {
    // 原实现读 e.detail.value，tap 事件没有该字段 → NaN，选择器失效
    var idx = Number(e.currentTarget.dataset.index);
    if (isNaN(idx)) return;
    this.setData({ outsIndex: idx });
    this.scheduleEV();
  },

  onOutsCustomInput: function (e) {
    this.setData({ outsCustomInput: e.detail.value });
    this.scheduleEV();
  },

  onPhaseTap: function (e) {
    this.setData({ phaseIndex: Number(e.currentTarget.dataset.index) });
    this.scheduleEV();
  },

  // 按底池比例快速填入对手下注：1/2、2/3、1 倍底池
  onQuickBet: function (e) {
    var ratio = Number(e.currentTarget.dataset.ratio) || 0;
    var pot = parseFloat(this.data.potInput) || 0;
    if (pot <= 0) {
      wx.showToast({ title: localization.getString('tools_err_pot'), icon: 'none' });
      return;
    }
    var bet = Math.round(pot * ratio * 10) / 10;
    this.setData({ betInput: String(bet) });
    this.scheduleEV();
  },

  onResetEv: function () {
    this.setData({ potInput: '100', betInput: '50', impliedInput: '', outsIndex: 2, outsCustomInput: '8', phaseIndex: 0 });
    this.recalcEV();
  },

  scheduleEV: function () {
    if (this._evTimer) clearTimeout(this._evTimer);
    var self = this;
    this._evTimer = setTimeout(function () {
      self._evTimer = null;
      self.recalcEV();
    }, 160);
  },

  recalcEV: function () {
    var L = localization.getString;
    var pot = parseFloat(this.data.potInput);
    var bet = parseFloat(this.data.betInput);
    var implied = parseFloat(this.data.impliedInput) || 0;
    if (implied < 0) implied = 0;

    // 输入不完整：给出明确提示，不抛 toast 打断输入
    if (!(pot > 0)) {
      this.setData({ evResult: null, evHint: this.data.potInput ? L('tools_err_pot') : L('tools_empty_ev') });
      return;
    }
    if (!(bet > 0)) {
      this.setData({ evResult: null, evHint: this.data.betInput ? L('tools_err_bet') : L('tools_empty_ev') });
      return;
    }

    var onTurn = this.data.phaseIndex === 1;
    var sel = this.data.outsOptions[this.data.outsIndex];
    var outs = (sel && sel.value > 0) ? sel.value : (parseInt(this.data.outsCustomInput, 10) || 0);
    outs = clamp(outs, 0, 20);

    // 未发牌数：翻牌圈 45 张（两条街）、转牌圈 44 张（一条街）
    var unknown = onTurn ? 44 : 45;
    var equity;
    if (onTurn) {
      equity = outs / unknown * 100;
    } else {
      equity = (1 - ((unknown - outs) / unknown) * ((unknown - 1 - outs) / (unknown - 1))) * 100;
    }

    // 跟注后底池 = 底池 + 2×下注；隐含赔率计入可赢总额
    var totalPot = pot + 2 * bet;
    var winTotal = totalPot + implied;
    var potOddsRatio = totalPot / bet;                    // 每投入 1 能赢多少
    var needEquity = bet / winTotal * 100;                // EV = 0 时的临界胜率
    var ev = equity / 100 * winTotal - bet;               // 跟注 EV

    var diff = equity - needEquity;
    var advice, verdictClass;
    if (diff > 3) { advice = L('gto_ev_positive'); verdictClass = 'pos'; }
    else if (diff < -3) { advice = L('gto_ev_negative'); verdictClass = 'neg'; }
    else { advice = L('gto_ev_break'); verdictClass = 'flat'; }

    var process = [
      { label: L('ev_x_potodds'), formula: fmt('ev_x_potodds_fmt', [pot, bet, potOddsRatio.toFixed(1)]) },
      { label: L('ev_x_need'), formula: fmt('ev_x_need_fmt', [bet, pot, bet, implied, needEquity.toFixed(1)]) },
      { label: L('ev_x_equity'), formula: fmt('ev_x_equity_fmt', [outs, unknown, equity.toFixed(1)]) },
      { label: L('ev_x_ev'), formula: fmt('ev_x_ev_fmt', [equity.toFixed(1), winTotal.toFixed(0), bet, signed(ev)]) }
    ];

    this.setData({
      evHint: '',
      evResult: {
        potOdds: potOddsRatio.toFixed(1),
        needEquity: needEquity.toFixed(1),
        equity: equity.toFixed(1),
        outs: outs,
        unknown: unknown,
        ev: signed(ev),
        positive: ev >= 0,
        verdictClass: verdictClass,
        advice: advice,
        // 对比条宽度（以 100% 为上限，避免视觉溢出）
        equityWidth: clamp(equity, 0, 100).toFixed(1),
        needWidth: clamp(needEquity, 0, 100).toFixed(1),
        process: process
      }
    });
  },

  /* ================= 选牌弹层 ================= */

  onOpenCardPicker: function (e) {
    var target = e.currentTarget.dataset.target;
    var index = Number(e.currentTarget.dataset.index);
    if (isNaN(index)) index = -1;
    var L = localization.getString;
    var title = target === 'my' ? L('tools_pick_my') : (target === 'opp' ? L('tools_pick_opp') : L('tools_pick_board'));
    this.setData({
      pickerOpen: true,
      pickerTarget: target,
      pickerIndex: index,
      pickerTitle: title,
      pickerRank: -1,
      pickerSuit: -1
    });
  },

  closeCardPicker: function () {
    this.setData({ pickerOpen: false, pickerTarget: '', pickerIndex: -1, pickerRank: -1, pickerSuit: -1 });
  },

  onPickRank: function (e) {
    this.setData({ pickerRank: Number(e.currentTarget.dataset.index) });
  },

  onPickSuit: function (e) {
    var suit = Number(e.currentTarget.dataset.index);
    var rank = this.data.pickerRank;
    if (rank < 0) {
      wx.showToast({ title: localization.getString('tools_pick_hint'), icon: 'none' });
      return;
    }
    this.commitCard(rank, suit);
  },

  // 已占用的牌：排除正在编辑的那一个牌位
  usedCardKeys: function (target, index) {
    var d = this.data;
    var used = {};
    var slots = [
      { list: d.myCards, name: 'my' },
      { list: d.oppCards, name: 'opp' },
      { list: d.boardCards, name: 'board' }
    ];
    for (var i = 0; i < slots.length; i++) {
      for (var j = 0; j < slots[i].list.length; j++) {
        if (slots[i].name === target && j === index) continue;
        var c = slots[i].list[j];
        used[c.r + '-' + c.s] = true;
      }
    }
    return used;
  },

  commitCard: function (r, s) {
    var d = this.data;
    var target = d.pickerTarget;
    var index = d.pickerIndex;
    var used = this.usedCardKeys(target, index);
    if (used[r + '-' + s]) {
      wx.showToast({ title: localization.getString('dup_card'), icon: 'none' });
      return;
    }
    var card = { r: r, s: s };
    var patch = { pickerOpen: false, pickerTarget: '', pickerIndex: -1, pickerRank: -1, pickerSuit: -1 };

    if (target === 'my' || target === 'opp') {
      var list = (target === 'my' ? d.myCards : d.oppCards).slice();
      var i = index >= 0 ? index : 0;
      list[i] = card;
      patch[target === 'my' ? 'myCards' : 'oppCards'] = list;
    } else {
      var board = d.boardCards.slice();
      if (index >= 0 && index < board.length) board[index] = card;
      else if (board.length < 5) board.push(card);
      patch.boardCards = board;
    }
    this.setData(patch);
    this.scheduleEquity();
  },

  onRemoveBoard: function (e) {
    var index = Number(e.currentTarget.dataset.index);
    var cards = this.data.boardCards.slice();
    cards.splice(index, 1);
    this.setData({ boardCards: cards });
    this.scheduleEquity();
  },

  onClearBoard: function () {
    if (this.data.boardCards.length === 0) return;
    this.setData({ boardCards: [] });
    this.scheduleEquity();
  },

  /* ================= 单挑胜率（实时） ================= */

  // 防抖 + 异步：选牌连续点击时不阻塞主线程，只结算最后一次
  scheduleEquity: function () {
    if (this._eqTimer) clearTimeout(this._eqTimer);
    var self = this;
    this._eqTimer = setTimeout(function () {
      self._eqTimer = null;
      self.recalcEquity();
    }, 120);
  },

  recalcEquity: function () {
    var L = localization.getString;
    var d = this.data;
    var myCards, oppCards, board;
    try {
      myCards = d.myCards.map(function (c) { return cardFromIndex(c.r, c.s); });
      oppCards = d.oppCards.map(function (c) { return cardFromIndex(c.r, c.s); });
      board = d.boardCards.map(function (c) { return cardFromIndex(c.r, c.s); });
    } catch (err) {
      console.error('equity input invalid:', err);
      return;
    }

    // 兜底校验（弹层已禁用重复牌，这里防万一）
    var seen = {};
    var dup = false;
    myCards.concat(oppCards).concat(board).forEach(function (c) {
      var k = cardKey(c);
      if (seen[k]) dup = true;
      seen[k] = true;
    });
    if (dup) {
      this.setData({ equityResult: null, equityHint: L('dup_card') });
      return;
    }

    // 精确枚举（board>=3）很快，直接同步；蒙特卡洛（board<3）较重，放到下一轮事件循环
    var self = this;
    if (board.length >= 3) {
      this.renderEquityResult(computeEquity(myCards, oppCards, board), board.length, L);
      return;
    }
    setTimeout(function () {
      self.renderEquityResult(computeEquity(myCards, oppCards, board), board.length, L);
    }, 0);
  },

  renderEquityResult: function (r, boardLen, L) {
    this.setData({
      equityHint: '',
      equityResult: {
        win: r.win.toFixed(1),
        tie: r.tie.toFixed(1),
        lose: r.lose.toFixed(1),
        winW: r.win.toFixed(2) + '%',
        tieW: r.tie.toFixed(2) + '%',
        loseW: r.lose.toFixed(2) + '%',
        sim: boardLen < 3,
        explain: L('equity_explain')
      }
    });
  },

  /* ================= 位置策略 ================= */

  onPosTap: function (e) {
    this.setData({ posIndex: Number(e.currentTarget.dataset.index) });
    this.buildPositionStrategy();
  },

  onPosSceneTap: function (e) {
    this.setData({ posSceneIndex: Number(e.currentTarget.dataset.index) });
    this.buildPositionStrategy();
  },

  // 位置汇总表（各位置开牌/3bet/4bet 范围规模）
  buildPosSummary: function () {
    var ranges = gtoEngine.PREFLOP_RANGES;
    var posKeys = ['UTG', 'MP', 'CO', 'BTN', 'SB', 'BB'];
    var types = { UTG: 'early', MP: 'middle', CO: 'late', BTN: 'late', SB: 'blinds', BB: 'blinds' };
    var L = localization.getString;
    var summary = posKeys.map(function (key) {
      var r = ranges[key] || {};
      var open = r.open || [];
      var three = r.vs3bet || [];
      var four = r.vs4bet || [];
      return {
        key: key,
        typeDisplay: L(types[key]) || types[key],
        openCount: open.length,
        openPct: Math.round(open.length / 169 * 100),
        threeCount: three.length,
        threePct: Math.round(three.length / 169 * 100),
        fourCount: four.length,
        fourPct: Math.round(four.length / 169 * 100)
      };
    });
    this.setData({ posSummary: summary });
  },

  // 选定位置 + 场景的 GTO 范围：分组列表 + 13×13 矩阵
  buildPositionStrategy: function () {
    var L = localization.getString;
    var posKey = this.data.posOptions[this.data.posIndex];
    var sceneIndex = this.data.posSceneIndex;
    var ranges = gtoEngine.PREFLOP_RANGES[posKey] || {};
    var range = ranges.open || [];
    if (sceneIndex === 1) range = ranges.vs3bet || ranges.open || [];
    else if (sceneIndex === 2) range = ranges.vs4bet || ranges.vs3bet || [];
    else if (sceneIndex === 3) range = ranges.defense || ranges.open || [];

    var types = { UTG: 'early', MP: 'middle', CO: 'late', BTN: 'late', SB: 'blinds', BB: 'blinds' };
    var typeDisplay = L(types[posKey]) || posKey;

    var inRange = {};
    var pairs = [], suited = [], offsuit = [];
    range.forEach(function (h) {
      inRange[h] = true;
      if (h.length === 2) pairs.push(h);
      else if (h.indexOf('s') >= 0) suited.push(h);
      else offsuit.push(h);
    });

    // 13×13 矩阵（行优先，与 rangeChart 的 RANKS 顺序一致）
    var matrix = [];
    for (var row = 0; row < 13; row++) {
      for (var col = 0; col < 13; col++) {
        var hand = rangeChart.getHandAt(row, col);
        matrix.push({
          h: hand,
          on: !!inRange[hand],
          pair: row === col
        });
      }
    }

    this.setData({
      rangeMatrix: matrix,
      posResult: {
        posKey: posKey,
        posDisplay: posKey,
        typeDisplay: typeDisplay,
        sceneDisplay: this.data.posSceneOptions[sceneIndex],
        pairs: pairs,
        suited: suited,
        offsuit: offsuit,
        totalCount: range.length,
        totalPct: Math.round(range.length / 169 * 100),
        standardLine: L('pos_line_' + posKey),
        advice: L('pos_adv_' + posKey)
      }
    });
  },

  /* ================= 保险（实时） ================= */

  onInsPotInput: function (e) {
    this.setData({ insPot: e.detail.value });
    this.scheduleIns();
  },

  onInsEquityChange: function (e) {
    this.setData({ insEquity: e.detail.value });
    this.scheduleIns();
  },

  onInsPayoutTap: function (e) {
    this.setData({ payoutIndex: Number(e.currentTarget.dataset.index) });
    this.scheduleIns();
  },

  onInsCoverTap: function (e) {
    this.setData({ coverIndex: Number(e.currentTarget.dataset.index) });
    this.scheduleIns();
  },

  onInsModeTap: function (e) {
    this.setData({ insMode: e.currentTarget.dataset.mode });
    this.recalcInsurance();
  },

  onInsStageTap: function (e) {
    this.setData({ insStageIndex: Number(e.currentTarget.dataset.index) });
    this.scheduleIns();
  },

  onInsOutsInput: function (e) {
    this.setData({ insOutsInput: e.detail.value });
    this.scheduleIns();
  },

  scheduleIns: function () {
    if (this._insTimer) clearTimeout(this._insTimer);
    var self = this;
    this._insTimer = setTimeout(function () {
      self._insTimer = null;
      self.recalcInsurance();
    }, 160);
  },

  recalcInsurance: function () {
    var L = localization.getString;
    var pot = parseFloat(this.data.insPot);
    if (!(pot > 0)) {
      this.setData({ insResult: null, insHint: this.data.insPot ? L('tools_err_pot') : L('tools_empty_ins') });
      return;
    }

    var ratio = [50, 60, 70, 80][this.data.payoutIndex];
    var coverRatio = this.data.coverIndex === 0 ? 1.0 : 0.5;
    var equity, outs = 0, unknown = 0, bustProb, bustTurn = null, bustRiver = null;

    if (this.data.insMode === 'outs') {
      outs = clamp(parseInt(this.data.insOutsInput, 10) || 0, 0, 20);
      if (this.data.insStageIndex === 1) {
        unknown = 44;
        bustProb = outs / unknown * 100;
      } else {
        unknown = 45;
        bustProb = (1 - ((unknown - outs) / unknown) * ((unknown - 1 - outs) / (unknown - 1))) * 100;
        bustTurn = outs / 45 * 100;
        bustRiver = ((45 - outs) / 45) * (outs / 44) * 100;
      }
      equity = Math.max(0, 100 - bustProb);
    } else {
      equity = clamp(parseFloat(this.data.insEquity) || 0, 0, 100);
      bustProb = 100 - equity;
    }

    var loseP = bustProb / 100;
    var r = ratio / 100;
    var insuredAmount = pot * coverRatio;             // 投保金额
    var premium = insuredAmount * loseP * r;          // 公平保费
    var payout = insuredAmount * r;                   // 保额
    var margin = 0.15;                                // 保险抽水 15%
    var actualPremium = premium * (1 + margin);
    var evNo = pot * equity / 100;                    // 不买保险 EV
    var evYes = evNo - premium * margin;              // 买保险 EV（扣抽水）

    var advice;
    if (bustProb >= 60) advice = L('ins_advice_high');
    else if (bustProb >= 30) advice = L('ins_advice_mid');
    else advice = L('ins_advice');

    var process = [];
    if (this.data.insMode === 'outs') {
      process.push({ label: L('ins_proc_bust'), formula: fmt('ins_proc_bust_fmt', [outs, unknown, bustProb.toFixed(1)]) });
    } else {
      process.push({ label: L('ins_proc_bust'), formula: fmt('ins_proc_bust_manual_fmt', [equity.toFixed(1), bustProb.toFixed(1)]) });
    }
    process.push({ label: L('ins_proc_premium'), formula: fmt('ins_proc_premium_fmt', [insuredAmount.toFixed(2), bustProb.toFixed(1), ratio, premium.toFixed(2)]) });
    process.push({ label: L('ins_proc_actual'), formula: fmt('ins_proc_actual_fmt', [premium.toFixed(2), (margin * 100).toFixed(0), actualPremium.toFixed(2)]) });

    this.setData({
      insHint: '',
      insResult: {
        equity: equity.toFixed(1),
        bustProb: bustProb.toFixed(1),
        bustTurn: bustTurn !== null ? bustTurn.toFixed(1) : null,
        bustRiver: bustRiver !== null ? bustRiver.toFixed(1) : null,
        outs: outs,
        unknown: unknown,
        insuredAmount: insuredAmount.toFixed(2),
        premium: premium.toFixed(2),
        actualPremium: actualPremium.toFixed(2),
        payout: payout.toFixed(2),
        evNo: signed(evNo),
        evYes: signed(evYes),
        evBetter: evYes >= evNo,
        loss: (premium * margin).toFixed(2),
        advice: advice,
        process: process
      }
    });
  },

  /* ================= 分享 ================= */

  onShareAppMessage: function () {
    return {
      title: localization.getString('share_title'),
      path: '/pages/tools/tools'
    };
  },

  onShareTimeline: function () {
    return {
      title: localization.getString('share_title')
    };
  },

  // 阻止弹层内部点击冒泡到遮罩
  noop: function () {}
});
