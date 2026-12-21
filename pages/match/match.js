// match.js
// 9人桌人机GTO训练对战页

var localization = require('../../utils/localization');
var matchEngine = require('../../utils/matchEngine');
var aiPlayer = require('../../utils/aiPlayer');
var aiStyles = require('../../utils/aiStyles');
var gtoEngine = require('../../utils/gtoEngine');
var pokerModels = require('../../utils/pokerModels');
var handEvaluator = require('../../utils/handEvaluator');
var storage = require('../../utils/storage');
var config = require('../../config');
var rewardedAd = require('../../utils/rewardedAd');
var user = require('../../utils/user');

var AUTO_NEXT_DELAY = 1500; // 摊牌后自动下一手延迟（毫秒）
// 全下跑马：公牌是一次性发完的，摊牌结果只在屏幕上停 1.5s 会看不清，单独拉长
var AUTO_NEXT_DELAY_RUNOUT = 2800;

// 筹码数字统一格式化：整数就不带小数点（3.0 → 3），非整数保留 1 位（3.5）
// 全页所有金额都走这里，避免出现「100.0 BB」「24.0」这种多余小数
function fmtChips(v) {
  var n = Number(v);
  if (!isFinite(n)) return '0';
  n = Math.round(n * 10) / 10;
  if (Math.abs(n - Math.round(n)) < 0.05) return String(Math.round(n));
  return n.toFixed(1);
}

Page({
  data: {
    match: null,
    // 渲染用
    table: {
      players: [],          // 9 个座位渲染数据
      topSeats: [],         // 顶部横排 2 席
      leftSeats: [],        // 左侧竖排 3 席
      rightSeats: [],       // 右侧竖排 3 席
      communityCards: [],   // 已发出的公共牌
      boardSlots: [],       // 未发出的公共牌占位（保持桌面中心尺寸稳定）
      pot: 0,
      phaseDisplay: '',
      phaseKey: '',
      handNumber: 0,
      actionLog: [],        // 当前手行动日志
      handResults: []       // 历史每手输赢
    },
    humanSeat: 0,
    humanPlayer: {},        // 人类座位渲染数据（底部手牌区专用）
    isHumanTurn: false,
    gtoAdvice: null,
    validActions: [],      // 人类可执行动作
    showBetPicker: false,
    betAmount: 0,
    betAmountText: '0',
    betPresets: [],        // 依场景动态生成：池比 / 2.5× / 3Bet / 4Bet / 全下
    betLevelName: '',      // 当前加注级别：下注 / 加注 / 开牌加注 / 3Bet / 4Bet
    betContext: '',        // 面板副标题：面对 6 · 底池 24
    betMin: 0,
    betMax: 0,
    betSliderStep: 1,
    betPotRatio: 0,        // 当前下注额占底池的百分比（下注面板展示）
    betPickerType: '',     // 'bet' or 'raise'
    // 结果展示（内嵌，非弹窗）
    handEnded: false,
    winnerBanner: '',      // 胜者横幅文本
    winners: [],
    matchOver: false,
    matchOverSummary: '',
    // 两个独立日志面板：右侧=当前手行动记录，左侧=每手牌输赢记录
    showActionLog: false,  // 右侧抽屉
    showHandLog: false,    // 左侧抽屉
    showDetail: false,    // 手牌详情浮层
    currentDetail: null,  // 当前查看的手牌详情快照
    texts: {},
    busy: false,           // AI 思考中
    rightTab: 'log',       // 右侧抽屉标签：log=行动记录，opp=对手风格
    opponents: []          // 8 位 AI 对手的风格信息
  },

  onLoad: function () {
    // 首屏把文案「构造好但不单独下发」，由 refresh() 的唯一一次 setData 一起带出。
    // 旧版 onLoad 完全不加载文案，整桌渲染完之后 onShow 才补 75 条 texts，
    // 等于先渲染一屏空白文案、再对整棵文案树做一次全量 diff（实测首屏 5 次 setData）。
    this.loadTexts(true);
    this.ensureLoginAndInit();
  },

  onShow: function () {
    // 语言没变时直接 return；只有在设置页切了语言再返回，才会真正下发新文案。
    this.loadTexts();
    this.ensureLoginAndInit(); // 从登录页返回等场景：登录成功后补齐初始化（幂等）
  },

  // ============ 登录校验 + 对局初始化/恢复 ============
  // 人机对战需要登录；已登录则优先恢复上次对局（退出再进入保持原进度，不自动重置）
  ensureLoginAndInit: function () {
    var self = this;
    if (!user.hasLoggedIn()) {
      if (this._loginAsked) return; // 避免重复弹窗
      this._loginAsked = true;
      wx.showModal({
        title: localization.getString('match_title'),
        content: localization.getString('match_login_required'),
        confirmText: localization.getString('login_go'),
        cancelText: localization.getString('cancel'),
        success: function (res) {
          if (res.confirm) {
            wx.navigateTo({ url: '/pages/login/login' });
          } else {
            wx.navigateBack({ fail: function () {} });
          }
        }
      });
      return;
    }
    this._loginAsked = false;
    if (this.data.match) {
      // 已初始化（含切后台/从登录页返回场景）：若卡在 AI 回合则续跑兜底
      var m0 = this.data.match;
      if (!m0.showdownResult && !matchEngine.isMatchOver(m0) && !this.data.handEnded &&
          m0.actingSeat !== -1 && m0.actingSeat !== this.data.humanSeat && !this.data.busy) {
        this.runAIIfNeeded();
      }
      return;
    }

    // 优先恢复上次存档：退出对战页/小程序后再次进入，牌局进度保持不变
    if (this.loadMatchState()) {
      this.refresh();
      if (this.data.handEnded && !this.data.matchOver) {
        // 恢复「摊牌后自动下一手」的节奏
        this._autoNextTimer = setTimeout(function () {
          if (self._stopped) return;
          self.onNextHand();
        }, AUTO_NEXT_DELAY);
      } else if (!this.data.matchOver) {
        // 恢复中断的 AI 行动回合（含人类行动回合，内部自动判断）
        this.runAIIfNeeded();
      }
      return;
    }

    // 无存档：新开一局
    var m = matchEngine.createMatch();
    matchEngine.startHand(m);
    this._handResults = []; // 每手牌输赢记录（累计，与行动记录分离）
    // match 只在逻辑层用（WXML 从头到尾没读过它）：实测整份引擎状态约 7KB
    // （34 张牌堆 2.8KB + 9 席 3.5KB + 日志），打进 setData 等于开局先把它
    // 序号化发到视图层再白扔。直接挂在 data 上，不触发渲染。
    this.data.match = m;
    // humanSeat 的 data 初值就是 0，不必再单独下发一次
    this.refresh();
    this.runAIIfNeeded();
  },

  // 存档 key：按本地账号隔离（与积分系统一致），未登录不会进入本页
  _stateKey: function () {
    return 'matchstate_' + user.getAccountId();
  },

  // 保存当前对局进度（含累计手牌记录）
  saveMatchState: function () {
    if (!this.data.match) return;
    try {
      wx.setStorageSync(this._stateKey(), {
        match: this.data.match,
        handResults: this._handResults || [],
        humanSeat: this.data.humanSeat || 0,
        handEnded: !!this.data.handEnded,
        matchOver: !!this.data.matchOver,
        matchOverSummary: this.data.matchOverSummary || '',
        winners: this.data.winners || [],
        winnerBanner: this.data.winnerBanner || '',
        ts: Date.now()
      });
    } catch (e) {
      console.error('saveMatchState failed:', e);
    }
  },

  // 节流存档：AI 每步行动都触发 refresh，若每次都同步写 storage 会造成卡顿。
  // 写的是整份引擎状态（含 52 张牌堆，约 15KB），wx.setStorageSync 走同步 IO，
  // 300ms 一次意味着一手牌写十几次；放宽到 700ms，摊牌/切后台/离开仍强制立即落盘。
  scheduleSaveState: function () {
    if (this._saveTimer) clearTimeout(this._saveTimer);
    var self = this;
    this._saveTimer = setTimeout(function () {
      self._saveTimer = null;
      self.saveMatchState();
    }, 700);
  },

  // 恢复上次对局进度，成功返回 true
  loadMatchState: function () {
    try {
      var s = wx.getStorageSync(this._stateKey());
      if (!s || !s.match || !s.match.players || !s.match.players.length) return false;
      // 旧存档兼容：给缺少风格的 AI 座位补上陪练人格
      matchEngine.ensureStyles(s.match);
      this._handResults = s.handResults || [];
      // 恢复对局时公共牌已发出，重置动画基准避免整桌重播发牌动画
      this._prevBoardLen = (s.match.communityCards || []).length;
      this.data.match = s.match; // 同上：逻辑层数据，不进视图层
      // 首屏不单独 setData：恢复字段交给 refresh() 合并进唯一一次下发。
      // 同时直接写 data，refresh 里若读到 handEnded / matchOver 能拿到新值。
      var restore = {
        humanSeat: s.humanSeat || 0,
        handEnded: !!s.handEnded,
        matchOver: !!s.matchOver,
        matchOverSummary: s.matchOverSummary || '',
        winners: s.winners || [],
        winnerBanner: s.winnerBanner || ''
      };
      for (var rk in restore) { this.data[rk] = restore[rk]; }
      this._extraPatch = restore;
      return true;
    } catch (e) {
      console.error('loadMatchState failed:', e);
      return false;
    }
  },

  onUnload: function () {
    this._stopped = true;
    clearTimeout(this._autoNextTimer);
    clearTimeout(this._saveTimer);
    this.saveMatchState(); // 离开页面立即落盘，避免节流存档丢失
  },

  onHide: function () {
    clearTimeout(this._autoNextTimer);
    clearTimeout(this._saveTimer);
    this.saveMatchState(); // 切后台立即落盘
  },

  loadTexts: function (silent) {
    var L = localization.getString;
    // 每次进页面 onShow 都会调到这里：语言没变就别重建 60+ 条文案。
    // silent 用于首屏：只构造、不下发，交给 refresh() 合并成唯一一次 setData。
    // 顺带把导航栏标题也收进来，只在语言变化时设一次。
    var lang = localization.getCurrentLanguage();
    if (this._textsLang === lang) return;
    this._textsLang = lang;
    wx.setNavigationBarTitle({ title: L('match_title') });
    var texts = {
        match_title: L('match_title'),
        match_subtitle: L('match_subtitle'),
        pot: L('pot'),
        phase_preflop: L('preflop'),
        phase_flop: L('flop'),
        phase_turn: L('turn'),
        phase_river: L('river'),
        phase_showdown: L('showdown'),
        fold: L('fold'),
        check: L('check'),
        call: L('call'),
        bet: L('bet'),
        raise: L('raise'),
        all_in: L('all_in'),
        confirm_bet: L('confirm'),
        cancel: L('cancel'),
        next_hand: L('next_hand'),
        reset_match: L('reset_match'),
        new_match: L('new_match'),
        thinking: L('ai_thinking'),
        you_win: L('you_win'),
        you_lose: L('you_lose'),
        hand_label: L('hand_label'),
        position: L('position'),
        stack: L('stack_depth'),
        in_pot: L('in_pot'),
        waiting: L('waiting'),
        winner: L('winner'),
        folded_tag: L('folded'),
        // 破产离席 ≠ 弃牌：这两种席位后手都是 0，但标签必须区分，否则看不出为什么没有 BB 数
        sitting_out_tag: L('sitting_out'),
        allin_tag: L('allin'),
        sitting_out: L('sitting_out'),
        bb_unit: L('units'),
        gto_tag: L('gto_tag'),
        reset_confirm: L('match_reset_confirm'),
        action_log: L('action_log'),
        auto_next: L('auto_next'),
        log_tab_action: L('log_tab_action'),
        log_tab_hands: L('log_tab_hands'),
        no_gambling: L('no_gambling'),
        view_detail: L('view_detail'),
        your_hand: L('your_hand'),
        board_cards: L('board_cards'),
        action_line: L('action_line'),
        pot_label: L('pot'),
        winner_label: L('winner'),
        showdown_label: L('showdown'),
        // 详情浮层新增
        profit_label: L('profit_label'),
        invest_label: L('invest_label'),
        wonback_label: L('wonback_label'),
        player_label: L('player_label'),
        hand_label_short: L('hand_label_short'),
        preflop_short: L('preflop_short'),
        flop_short: L('flop_short'),
        turn_short: L('turn_short'),
        river_short: L('river_short'),
        result_label: L('result_label'),
        // GTO建议区
        best_hand_label: L('best_hand_label'),
        win_rate_label: L('win_rate_label'),
        hand_premature: L('hand_premature'),
        // 手牌质量等级（用于WXML中human-hq-tag颜色类匹配：hq-热/冷）
        hq_super: L('hq_super'),
        hq_strong: L('hq_strong'),
        hq_medium: L('hq_medium'),
        hq_weak: L('hq_weak'),
        hq_junk: L('hq_junk'),
        // 顶栏入口 + 对手风格面板
        tab_hands: L('match_tab_hands'),
        tab_action: L('match_tab_action'),
        tab_opp: L('match_tab_opp'),
        opponents_title: L('match_opponents'),
        opp_hint: L('match_opp_hint'),
        opp_style_label: L('match_opp_style'),
        gto_hint: L('match_gto_hint'),
        gto_primary: L('gto_primary'),
        gto_action_fallback: L('gto_action_fallback'),
        reset_short: L('reset_short'),
        // 顶栏桌况 + 本人本轮下注标签
        match_blinds_label: L('match_blinds_label'),
        match_table_suffix: L('match_table_suffix'),
        match_street_bet: L('match_street_bet')
    };

    if (silent) {
      // 挂在逻辑层，refresh() 会把 texts 一起写进那一次 setData
      this.data.texts = texts;
      this._textsPending = true;
    } else {
      this.setData({ texts: texts });
      // 走到这里说明语言刚变过。行动日志、座位风格缩写、GTO 动作名、
      // 手牌质量、本人名称都是「算好写进 data 的字符串」，只换 texts
      // 会留下半屏旧语言，所以整桌重建一次（仅语言变化时，平时守卫直接 return）。
      if (this.data.match) {
        this.refresh();
      } else {
        this.refreshPhaseDisplay();
      }
    }
  },

  // 刷新渲染数据
  refresh: function () {
    var m = this.data.match;
    if (!m) return;
    var L = localization.getString;
    var phaseMap = {
      preflop: L('preflop'),
      flop: L('flop'),
      turn: L('turn'),
      river: L('river'),
      showdown: L('showdown')
    };

    // 人类当前可执行动作（用于按钮显示/隐藏，含 canBet/canRaise 准确判断）
    var humanActions = matchEngine.getValidActions(m, this.data.humanSeat);
    var hFlags = { canCheck: false, canCall: false, canBet: false, canRaise: false };
    var betConstraint = null;
    var raiseConstraint = null;
    for (var ai = 0; ai < humanActions.length; ai++) {
      var at = humanActions[ai].type;
      if (at === 'check') hFlags.canCheck = true;
      else if (at === 'call') hFlags.canCall = true;
      else if (at === 'bet') { hFlags.canBet = true; betConstraint = humanActions[ai]; }
      else if (at === 'raise') { hFlags.canRaise = true; raiseConstraint = humanActions[ai]; }
    }
    // 按钮上的金额提示（专业牌桌习惯：跟注/加注直接告诉你这一手要出多少）
    var meP = m.players[this.data.humanSeat];
    var toCallAmt = Math.max(0, m.currentBet - meP.currentBet);
    var callText = '';
    if (hFlags.canCall && meP) {
      var payCall = Math.min(toCallAmt, meP.stack);
      callText = (payCall >= meP.stack - 0.001) ? L('all_in') : fmtChips(payCall);
    }
    var betTargetText = hFlags.canBet && betConstraint
      ? fmtChips(this.defaultBetTo('bet', m, betConstraint.minTo, betConstraint.maxTo)) : '';
    var raiseTargetText = hFlags.canRaise && raiseConstraint
      ? fmtChips(this.defaultBetTo('raise', m, raiseConstraint.minTo, raiseConstraint.maxTo)) : '';

    var players = [];
    var humanSeatIdx = this.data.humanSeat;
    for (var i = 0; i < matchEngine.NUM_SEATS; i++) {
      var p = m.players[i];
      var cards = [];
      // 摊牌阶段或人类自身：亮牌
      var reveal = p.isHuman || (m.phase === 'showdown' && m.showdownResult && !p.folded);
      for (var c = 0; c < p.hand.length; c++) {
        if (reveal) {
          cards.push({
            display: matchEngine.cardDisplay(p.hand[c]),
            // 摊牌座位卡改成「点数上 / 花色下」两行，两个字段都要给全。
            // 旧版只给点数、靠红黑文字色区分花色，用户看不出是红桃还是方块。
            rankChar: p.hand[c] && p.hand[c].rank ? p.hand[c].rank.display : '',
            suitChar: p.hand[c] && p.hand[c].suit ? p.hand[c].suit.symbol : '',
            cardClass: matchEngine.cardClass(p.hand[c])
          });
        } else {
          cards.push({ display: '', rankChar: '', suitChar: '', cardClass: 'card-back' });
        }
      }
      // 摊牌结果
      var result = (m.showdownResult && m.showdownResult[i]) || null;
      var handRankDisplay = '';
      if (result && result.handRankKey && !p.folded) {
        handRankDisplay = L(result.handRankKey);
      }
      // 人类的牌型/胜率/手牌质量（始终计算，不依赖 GTO 回合）
      var handQuality = '';
      var winRate = '';
      var bestHand = '';
      if (i === humanSeatIdx && !p.folded && p.hand && p.hand.length === 2) {
        // 胜率
        var equity = gtoEngine.estimateEquity(p.hand, m.communityCards);
        winRate = Math.round(equity * 100);
        // 翻前：手牌质量等级
        if (m.phase === 'preflop') {
          var tier = gtoEngine.getHandTier(p.hand);
          if (tier && tier.equity) {
            var eq = tier.equity;
            if (eq >= 0.80) handQuality = L('hq_super');
            else if (eq >= 0.65) handQuality = L('hq_strong');
            else if (eq >= 0.50) handQuality = L('hq_medium');
            else if (eq >= 0.35) handQuality = L('hq_weak');
            else handQuality = L('hq_junk');
          }
        } else if (m.communityCards.length >= 3) {
          // 翻后：最佳牌型
          var allCards = p.hand.concat(m.communityCards);
          var evaluated = handEvaluator.evaluateHand(allCards);
          bestHand = L(evaluated.rank.displayKey);
        }
      }
      players.push({
        seat: i,
        name: p.isHuman ? L('you') : p.name,
        // 头像首字母：跟随语言（中文「你」/ 英文 "Y"），旧版写死「你」，英文态残留
        initial: p.isHuman ? String(L('you')).charAt(0).toUpperCase()
                          : String(p.name || '?').charAt(0).toUpperCase(),
        // 摊牌亮牌才在座位卡上浮出扑克牌，未亮牌不占位
        revealed: Boolean(reveal) && p.hand && p.hand.length === 2,
        // 陪练人格（人类座位为空）：用于座位卡片上的风格标签
        styleKey: p.isHuman ? '' : aiStyles.get(p.aiStyle).key,
        styleShort: p.isHuman ? '' : L(aiStyles.get(p.aiStyle).shortKey),
        position: p.position,
        stack: fmtChips(p.stack),
        currentBet: p.currentBet > 0 ? fmtChips(p.currentBet) : '',
        totalBet: fmtChips(p.totalBet),
        cards: cards,
        folded: p.folded,
        allIn: p.allIn,
        sittingOut: p.sittingOut,
        isHuman: p.isHuman,
        isActing: m.actingSeat === i,
        isButton: m.buttonSeat === i,
        lastActionDisplay: this.actionLabel(p.lastAction),
        lastActionKey: p.lastAction || '',
        isWinner: result && result.isWinner,
        handRankDisplay: handRankDisplay,
        // 按钮可见性仅对人类座位有意义；用 getValidActions 精确判断
        canCheck: p.isHuman ? hFlags.canCheck : (p.currentBet >= m.currentBet),
        canCall: p.isHuman ? hFlags.canCall : (p.currentBet < m.currentBet),
        canBet: p.isHuman ? hFlags.canBet : false,
        canRaise: p.isHuman ? hFlags.canRaise : false,
        wonAmount: result ? fmtChips(result.won) : '',
        profitAmount: result ? fmtChips(result.won - p.totalBet) : '',
        // 人类专属：翻前手牌质量 / 胜率 / 翻后最佳牌型
        handQuality: handQuality,
        winRate: winRate,
        bestHand: bestHand
      });
    }

    // 人类座位追加：按钮金额提示 + 底池赔率（仅在轮到人类时计算，其它时候留空）
    var humanRendered = players[humanSeatIdx];
    if (humanRendered) {
      humanRendered.toCallText = this.data.match && m.actingSeat === humanSeatIdx ? callText : '';
      humanRendered.betTargetText = m.actingSeat === humanSeatIdx ? betTargetText : '';
      humanRendered.raiseTargetText = m.actingSeat === humanSeatIdx ? raiseTargetText : '';
    }

    var prevBoardLen = this._prevBoardLen || 0;
    // 新一手牌时公共牌数量减少，重置基准
    if (m.communityCards.length < prevBoardLen) {
      prevBoardLen = 0;
    }
    // 未发出的公共牌位（占位用，保证底池/牌面区域高度不随发牌跳动）
    var boardSlots = [];
    for (var bs = m.communityCards.length; bs < 5; bs++) boardSlots.push(bs);

    var communityCards = m.communityCards.map(function (c, idx) {
      return {
        display: matchEngine.cardDisplay(c),
        // 牌面拆成两行显示：点数单列、花色单列，放大后也不会被牌宽裁掉
        rankChar: c && c.rank ? c.rank.display : '',
        suitChar: c && c.suit ? c.suit.symbol : '',
        cardClass: matchEngine.cardClass(c),
        isNew: idx >= prevBoardLen
      };
    });
    this._prevBoardLen = m.communityCards.length;

    // 顺时针桌位排列（人类在底部 seat0，引擎 (seat+1)%9 递增）
    // 顺时针物理路径：0(底)→1(左下)→2(左中)→3(左上)→4(顶左)→5(顶右)→6(右上)→7(右中)→8(右下)→0
    //
    // 两套方位字段，语义分开，别混用：
    //   chipDirection —— 只决定「台面筹码」贴哪条边（永远朝向桌心），顶排两席与左右两列同一套规则
    //   side          —— 决定整张卡片是否镜像：l = 桌子左半边（头像靠左、文字靠右）
    //                    r = 桌子右半边（头像靠右、文字靠左），两侧互为镜像
    var topSeats = [players[4], players[5]];
    topSeats[0].chipDirection = 'right';
    topSeats[1].chipDirection = 'left';
    topSeats[0].side = 'l';
    topSeats[1].side = 'r';
    var leftSeats = [players[3], players[2], players[1]];
    leftSeats[0].chipDirection = 'right';
    leftSeats[1].chipDirection = 'right';
    leftSeats[2].chipDirection = 'right';
    leftSeats[0].side = 'l';
    leftSeats[1].side = 'l';
    leftSeats[2].side = 'l';
    var rightSeats = [players[6], players[7], players[8]];
    rightSeats[0].chipDirection = 'left';
    rightSeats[1].chipDirection = 'left';
    rightSeats[2].chipDirection = 'left';
    rightSeats[0].side = 'r';
    rightSeats[1].side = 'r';
    rightSeats[2].side = 'r';

    // 构建行动日志（仅当前手）
    var logEntries = this.buildActionLog(m);
    // 构建每手牌输赢记录（累计）
    var handResults = this.buildHandResults(m);

    // 对手风格清单只在「对手」抽屉打开时才构建：8 段风格文案约 1.5KB，
    // 每步 AI 行动都重发一份纯属浪费；抽屉打开时由 onOpenOpponents 补一次
    var needOpp = this.data.showActionLog && this.data.rightTab === 'opp';

    // 人类行动回合：计算GTO推荐（AI 回合无需，减少一次 setData）
    var gto = null;
    if (m.actingSeat === this.data.humanSeat && !m.showdownResult) {
      gto = this.computeGtoAdvice(m);
    }

    // 人类当前可执行动作（仅人类回合有效，AI 回合为空）
    // humanActions 在上面已经算过一次（判按钮显隐），这里复用，别重复调引擎
    var validActions = (m.actingSeat === this.data.humanSeat && !m.showdownResult) ? humanActions : [];
    var showBetPicker = false;

    // 合并为一次 setData：避免每次 AI 行动触发 3 次 setData 导致渲染抖动。
    // 首屏还把 texts / 存档恢复字段 / busy 一起并进来，整页只下发一次。
    var patch = {
      table: {
        // players 不下发：WXML 用的是 topSeats/leftSeats/rightSeats 三组引用，
        // 再发一份 9 席副本等于把传输量翻倍
        topSeats: topSeats,
        leftSeats: leftSeats,
        rightSeats: rightSeats,
        communityCards: communityCards,
        boardSlots: boardSlots,
        pot: fmtChips(m.pot),
        phaseDisplay: phaseMap[m.phase] || m.phase,
        phaseKey: m.phase,
        handNumber: m.handNumber,
        // 顶栏桌况取自引擎常量，避免把盲注/人数写死在 WXML 里
        blindsText: fmtChips(matchEngine.SB_AMOUNT) + '/' + fmtChips(matchEngine.BB_AMOUNT),
        seatCount: matchEngine.NUM_SEATS,
        actionLog: logEntries,
        handResults: handResults
      },
      humanPlayer: players[this.data.humanSeat] || {},
      isHumanTurn: m.actingSeat === this.data.humanSeat && !m.showdownResult,
      gtoAdvice: gto,
      validActions: validActions,
      showBetPicker: showBetPicker,
      opponents: needOpp ? this.buildOpponents(m) : this.data.opponents,
      // AI 正在思考时就地置位，runAIIfNeeded 不必再补一次 setData({busy:true})
      busy: m.actingSeat !== -1 && m.actingSeat !== this.data.humanSeat &&
            !m.showdownResult && !matchEngine.isMatchOver(m)
    };
    if (this._textsPending) {
      patch.texts = this.data.texts;
      this._textsPending = false;
    }
    if (this._extraPatch) {
      for (var ek in this._extraPatch) { patch[ek] = this._extraPatch[ek]; }
      this._extraPatch = null;
    }
    this.setData(patch);

    // 进度快照：延迟到空闲时保存，避免每步 AI 行动同步写 storage 造成卡顿
    this.scheduleSaveState();
  },

  // 对手风格清单（右侧抽屉「对手」标签页）：只在需要时构建
  buildOpponents: function (m) {
    var L = localization.getString;
    if (!m || !m.players) return [];
    var list = [];
    for (var op = 1; op < matchEngine.NUM_SEATS; op++) {
      var pl = m.players[op];
      if (!pl) continue;
      var st = aiStyles.get(pl.aiStyle);
      list.push({
        seat: op,
        name: pl.name,
        position: pl.position,
        styleKey: st.key,
        styleName: L(st.nameKey),
        styleDesc: L(st.descKey),
        vpip: st.vpip,
        pfr: st.pfr,
        stack: fmtChips(pl.stack),
        isActing: m.actingSeat === op,
        folded: pl.folded,
        sittingOut: pl.sittingOut
      });
    }
    return list;
  },

  // 计算GTO推荐策略
  computeGtoAdvice: function (m) {
    var seat = this.data.humanSeat;
    var p = m.players[seat];
    if (!p || p.folded || p.allIn) return null;
    var L = localization.getString;
    try {
      var toCall = m.currentBet - p.currentBet;
      var posObj = matchEngine.mapToGtoPosition(p.position);
      var myCommit = (p.position === 'SB' ? matchEngine.SB_AMOUNT : (p.position === 'BB' ? matchEngine.BB_AMOUNT : 0));
      var raiseLevel = m.raiseLevel || 0;
      var facingBet;
      if (m.phase === 'preflop') {
        facingBet = raiseLevel > 0 && m.currentBet > myCommit + 0.01;
      } else {
        facingBet = toCall > 0;
      }
      var scene = {
        playerHand: p.hand,
        communityCards: m.communityCards,
        playerPosition: posObj,
        phase: pokerModels.GamePhase.fromString(m.phase) || pokerModels.GamePhase.PREFLOP,
        facingBet: facingBet,
        potSize: m.pot,
        betToCall: toCall,
        raiseLevel: raiseLevel,
        opponentAction: null,
        scenarioType: null
      };
      var strategies = gtoEngine.getStrategy(scene);
      if (!strategies || strategies.length === 0) return null;

      // 计算最佳牌型（手牌+公共牌）
      var bestHandName = '';
      if (m.communityCards.length >= 3) {
        var allCards = p.hand.concat(m.communityCards);
        var evaluated = handEvaluator.evaluateHand(allCards);
        bestHandName = L(evaluated.rank.displayKey);
      } else {
        bestHandName = L('hand_premature'); // 尚未组成
      }

      // 计算预估胜率
      var equity = gtoEngine.estimateEquity(p.hand, m.communityCards);
      var winRate = Math.round(equity * 100);

      // 取频率最高的前 3 个动作。
      // 引擎内部 move 有 15 种，必须逐一翻成「人看得懂的动作」；缺一个就会在界面上
      // 露出裸英文键名。tone 与底部四个操作按钮同色，用户一眼能把建议对到该按哪颗键。
      // limp 在无人下注（toCall=0）时实际就是过牌，不能显示成「平跟」。
      var betWord = L('bet');
      var potWord = L('pot_label');
      var noBetYet = toCall <= 0;
      var actionMap = {
        fold:   { label: L('fold'),       tone: 'fold' },
        check:  { label: L('check'),      tone: 'check' },
        call:   { label: L('call'),       tone: 'call' },
        limp:   noBetYet ? { label: L('check'), tone: 'check' }
                         : { label: L('limp'),  tone: 'call' },
        raise:  { label: L('raise'),      tone: 'raise' },
        raise20:{ label: L('raise'),      tone: 'raise' },
        raise25:{ label: L('raise'),      tone: 'raise' },
        bet33:  { label: betWord + ' ⅓ ' + potWord,  tone: 'raise' },
        bet50:  { label: betWord + ' ½ ' + potWord,  tone: 'raise' },
        bet75:  { label: betWord + ' ¾ ' + potWord,  tone: 'raise' },
        bet100: { label: betWord + ' 1× ' + potWord, tone: 'raise' },
        '3bet': { label: L('3bet'),       tone: 'raise' },
        '4bet': { label: L('4bet'),       tone: 'raise' },
        '5bet': { label: L('5bet'),       tone: 'raise' },
        all_in: { label: L('all_in'),     tone: 'allin' }
      };
      // 按推荐频率降序排序，确保最推荐的动作排在第一位
      var sorted = strategies.slice().sort(function (a, b) {
        return (b.freq || 0) - (a.freq || 0);
      });
      var advice = [];
      for (var i = 0; i < Math.min(sorted.length, 3); i++) {
        var s = sorted[i];
        var meta = actionMap[s.move] || { label: L('gto_action_fallback'), tone: 'call' };
        var pct = Math.max(0, Math.min(100, Math.round((s.freq || 0) * 100)));
        advice.push({
          move: s.move,
          label: meta.label,
          tone: meta.tone,
          freq: pct,
          freqWidth: pct,
          ev: (s.ev || 0).toFixed(2),
          isTop: i === 0
        });
      }
      return {
        phase: m.phase,
        position: p.position,
        pot: fmtChips(m.pot),
        toCall: fmtChips(toCall),
        bestHand: bestHandName,
        winRate: winRate,
        actions: advice
      };
    } catch (e) {
      console.error('[GTO] computeGtoAdvice error:', e.message, e.stack);
      return null;
    }
  },

  // 只更新阶段徽章：切语言时用。
  // 以前这里直接调 refresh()，等于每次 onShow 白跑一次整桌重渲染（9 席 + GTO + 底部）
  refreshPhaseDisplay: function () {
    var m = this.data.match;
    if (!m || !this.data.table) return;
    var next = localization.getString(m.phase) || m.phase;
    // refresh() 已经下发了同样的值（首屏尤其常见），别再触发一次无意义 diff
    if (this.data.table.phaseDisplay === next && this.data.table.phaseKey === m.phase) return;
    this.setData({
      'table.phaseDisplay': next,
      'table.phaseKey': m.phase
    });
  },

  // 格式化单条动作日志
  formatLogEntry: function (entry, m) {
    var L = localization.getString;
    var phaseMap = {
      preflop: L('preflop'),
      flop: L('flop'),
      turn: L('turn'),
      river: L('river'),
      showdown: L('showdown')
    };
    var actionLabelMap = {
      fold: L('fold'),
      check: L('check'),
      call: L('call'),
      bet: L('bet'),
      raise: L('raise'),
      all_in: L('all_in'),
      blinds: L('blinds')
    };
    var player = m.players[entry.seat];
    var actionLabel = actionLabelMap[entry.type] || entry.type;
    var amountText = entry.amount > 0 ? ' ' + fmtChips(entry.amount) : '';
    var posText = player ? player.position : '';
    var name = entry.name || (player ? player.name : ('seat' + entry.seat));
    return {
      seat: entry.seat,
      name: name,
      position: posText,
      phase: phaseMap[entry.phase] || entry.phase,
      phaseKey: entry.phase,
      action: actionLabel,
      amount: entry.amount,
      amountText: amountText,
      isHuman: player ? player.isHuman : false,
      text: posText + ' ' + name + ' ' + actionLabel + amountText
    };
  },

  // 构建行动日志：仅当前手（行动记录 = 当前手每一步动作）
  buildActionLog: function (m) {
    if (!m.actionLog || m.actionLog.length === 0) return [];
    var result = [];
    for (var c = 0; c < m.actionLog.length; c++) {
      result.push(this.formatLogEntry(m.actionLog[c], m));
    }
    return result;
  },

  // 构建每手牌输赢记录（累计，由 onHandEnd 快照，此处仅返回）
  // 倒序返回：最新的手牌在最上面
  buildHandResults: function (m) {
    return (this._handResults || []).slice().reverse();
  },

  // 构建单手详细快照（用于左侧列表点击查看详情）
  // 打到哪一步记录哪一步：preflop 必有，flop/turn/river 仅当已发牌
  buildHandDetail: function (m, winners) {
    var L = localization.getString;
    var phaseLabelMap = {
      preflop: L('preflop'), flop: L('flop'), turn: L('turn'), river: L('river'), showdown: L('showdown')
    };
    var actionLabelMap = {
      fold: L('fold'), check: L('check'), call: L('call'),
      bet: L('bet'), raise: L('raise'), all_in: L('all_in'),
      blinds: L('blinds')
    };

    // 我的手牌（始终记录）
    var myHand = [];
    var me = m.players[this.data.humanSeat];
    if (me && me.hand) {
      for (var h = 0; h < me.hand.length; h++) {
        myHand.push({
          display: matchEngine.cardDisplay(me.hand[h]),
          cardClass: matchEngine.cardClass(me.hand[h])
        });
      }
    }

    // 公共牌按街拆分：flop=[0..2], turn=[3], river=[4]
    var board = m.communityCards || [];
    var reached = { preflop: true, flop: board.length >= 3, turn: board.length >= 4, river: board.length >= 5 };
    var boardAt = {
      preflop: [],
      flop: board.slice(0, 3),
      turn: board.slice(0, 4),
      river: board.slice(0, 5)
    };

    // 按 phase 分组行动日志
    var actionsByPhase = { preflop: [], flop: [], turn: [], river: [] };
    if (m.actionLog) {
      for (var a = 0; a < m.actionLog.length; a++) {
        var entry = m.actionLog[a];
        var ph = entry.phase || 'preflop';
        if (!actionsByPhase[ph]) actionsByPhase[ph] = [];
        var player = m.players[entry.seat];
        var alabel = actionLabelMap[entry.type] || entry.type;
        var amtText = entry.amount > 0 ? ' ' + fmtChips(entry.amount) : '';
        var pname = entry.seat === 0 ? L('you') : (player ? player.name : ('seat' + entry.seat));
        var pos = player ? player.position : '';
        actionsByPhase[ph].push({
          seat: entry.seat,
          name: pname,
          position: pos,
          action: alabel,
          amountText: amtText,
          isHuman: entry.seat === 0,
          text: pos + ' ' + pname + ' ' + alabel + amtText
        });
      }
    }

    // 组装各街段（只含已到达的）
    var phases = [];
    var order = ['preflop', 'flop', 'turn', 'river'];
    for (var oi = 0; oi < order.length; oi++) {
      var key = order[oi];
      if (!reached[key]) continue;
      var phaseBoard = [];
      for (var b = 0; b < boardAt[key].length; b++) {
        phaseBoard.push({
          display: matchEngine.cardDisplay(boardAt[key][b]),
          cardClass: matchEngine.cardClass(boardAt[key][b])
        });
      }
      phases.push({
        phase: key,
        phaseLabel: phaseLabelMap[key],
        board: phaseBoard,
        actions: actionsByPhase[key] || []
      });
    }

    // 摊牌结果判定：弃牌致胜 / 正常摊牌。
    // 旧版这里还构建一份 revealedHands（9 席 × 2 张牌 + 文案），但 WXML 从未读取，
    // 属于每手结算都白算一遍的残留，已删除；座位卡上的亮牌由 buildTable 单独构建。
    var endedBy = (m.phase === 'showdown') ? 'showdown' : 'fold';

    // 9人行动统计（每位玩家的各街完整动作序列，含 open→3bet→4bet→5bet）
    var pActionsByPlayer = [];
    for (var sa = 0; sa < matchEngine.NUM_SEATS; sa++) {
      pActionsByPlayer.push({ preflop: '', flop: '', turn: '', river: '' });
    }
    // 每个阶段的下注/加注计数（区分 open / 3bet / 4bet / 5bet）
    var phaseAggro = { preflop: 0, flop: 0, turn: 0, river: 0 };
    if (m.actionLog) {
      for (var la = 0; la < m.actionLog.length; la++) {
        var ent = m.actionLog[la];
        var eph = ent.phase || 'preflop';
        var eal = '';
        if (ent.type === 'bet') {
          phaseAggro[eph] = 1;
          eal = L('open_bet');
        } else if (ent.type === 'raise') {
          phaseAggro[eph]++;
          if (phaseAggro[eph] <= 1) eal = L('open_bet');
          else if (phaseAggro[eph] === 2) eal = '3bet';
          else if (phaseAggro[eph] === 3) eal = '4bet';
          else if (phaseAggro[eph] === 4) eal = '5bet';
          else eal = (phaseAggro[eph] + 1) + 'bet';
        } else {
          eal = actionLabelMap[ent.type] || ent.type;
        }
        // 有金额则附加 (X.X)
        if (ent.amount > 0) {
          eal = eal + '(' + fmtChips(ent.amount) + ')';
        }
        // 同一玩家在同一阶段可能有多次动作（如开局→再加注），用→拼接
        if (pActionsByPlayer[ent.seat]) {
          if (pActionsByPlayer[ent.seat][eph]) {
            pActionsByPlayer[ent.seat][eph] += '→' + eal;
          } else {
            pActionsByPlayer[ent.seat][eph] = eal;
          }
        }
      }
    }

    // 公共牌（始终5张，未发即牌背）
    var boardCards = [];
    for (var bc = 0; bc < 5; bc++) {
      if (bc < board.length) {
        boardCards.push({
          display: matchEngine.cardDisplay(board[bc]),
          cardClass: matchEngine.cardClass(board[bc])
        });
      } else {
        boardCards.push({ display: '', cardClass: 'card-back' });
      }
    }

    // 人类在这手牌的总投入（盈利计算需要）
    var mySeat = this.data.humanSeat;
    var me = m.players[mySeat];
    var myTotalBet = 0;
    if (m.actionLog) {
      for (var ab = 0; ab < m.actionLog.length; ab++) {
        var aent = m.actionLog[ab];
        if (aent.seat === mySeat && aent.amount > 0) myTotalBet += aent.amount;
      }
    }
    // 人类从这手牌赢回的金额（从 winners 快照中取）
    var myWonAmount = 0;
    for (var ww = 0; ww < winners.length; ww++) {
      if (winners[ww].seat === mySeat) {
        myWonAmount = parseFloat(winners[ww].amount) || 0;
        break;
      }
    }
    var myProfit = myWonAmount - myTotalBet;
    // 格式化保留 1 位小数，显示 +1.0 / -2.5
    var myProfitText = (myProfit >= 0 ? '+' : '') + fmtChips(myProfit);

    // 9位玩家卡片数据（顺时针位置顺序：UTG→UTG1→UTG2→MP→HJ→CO→BTN→SB→BB，用于每玩家一行的表格）
    var POS_NAMES = matchEngine.POSITION_NAMES || ['BTN','SB','BB','UTG','UTG1','UTG2','MP','HJ','CO'];
    var playerMatrix = [];
    for (var sm = 0; sm < matchEngine.NUM_SEATS; sm++) {
      var pm = m.players[sm];
      var pmRes = (m.showdownResult && m.showdownResult[sm]) || null;
      // 手牌显示规则：人类永远亮牌；摊牌阶段且未弃的玩家亮牌；其余显示牌背
      var pCards = [];
      var reveal = sm === mySeat || (endedBy === 'showdown' && !pm.folded);
      if (pm.hand) {
        for (var hc = 0; hc < pm.hand.length; hc++) {
          if (reveal) {
            pCards.push({
              display: matchEngine.cardDisplay(pm.hand[hc]),
              cardClass: matchEngine.cardClass(pm.hand[hc])
            });
          } else {
            pCards.push({ display: '', cardClass: 'card-back' });
          }
        }
      }
      // 各街动作（4单元格）
      var act = pActionsByPlayer[sm] || {};
      var actLines = [];
      if (act.preflop) actLines.push(phaseLabelMap.preflop + ':' + act.preflop);
      if (act.flop) actLines.push(phaseLabelMap.flop + ':' + act.flop);
      if (act.turn) actLines.push(phaseLabelMap.turn + ':' + act.turn);
      if (act.river) actLines.push(phaseLabelMap.river + ':' + act.river);
      // 计算顺时针位置排序索引：UTG 为第 0 列，UTG1=1 ... BB=8
      var d = POS_NAMES.indexOf(pm.position);
      if (d < 0) d = 0;
      var colIndex = (d - 3 + 9) % 9;
      playerMatrix.push({
        colIndex: colIndex,
        seat: sm,
        name: sm === mySeat ? L('you') : pm.name,
        position: pm.position,
        folded: pm.folded,
        allIn: pm.allIn,
        isWinner: pmRes && pmRes.isWinner,
        isHuman: sm === mySeat,
        handRank: pmRes && pmRes.handRankKey ? L(pmRes.handRankKey) : '',
        won: pmRes ? fmtChips(pmRes.won) : '',
        cards: pCards,
        preflop: act.preflop || '',
        flop: act.flop || '',
        turn: act.turn || '',
        river: act.river || '',
        actionLine: actLines.join(' / ')
      });
    }
    // 按逆序排列（BB 最先，UTG 最后）
    playerMatrix.sort(function (a, b) { return b.colIndex - a.colIndex; });

    var phaseOrder = ['preflop', 'flop', 'turn', 'river'];
    var matrixRows = [];
    for (var mi = 0; mi < phaseOrder.length; mi++) {
      var mk = phaseOrder[mi];
      if (!reached[mk]) continue;
      var mCells = [];
      for (var ms = 0; ms < matchEngine.NUM_SEATS; ms++) {
        mCells.push({
          seat: ms,
          action: pActionsByPlayer[ms][mk] || '',
          isHuman: ms === 0
        });
      }
      matrixRows.push({ phase: mk, label: phaseLabelMap[mk], cells: mCells });
    }

    return {
      handNumber: m.handNumber,
      pot: fmtChips(m.pot),
      endedBy: endedBy,
      endedByLabel: endedBy === 'fold' ? L('fold') : L('showdown'),
      myHand: myHand,
      myTotalBet: fmtChips(myTotalBet),
      myWonAmount: fmtChips(myWonAmount),
      myProfit: Number(myProfit.toFixed(1)),
      myProfitText: myProfitText,
      boardCards: boardCards,
      phases: phases,
      winners: winners,
      playerMatrix: playerMatrix,
      matrixRows: matrixRows
    };
  },

  // 动作中文展示
  actionLabel: function (act) {
    var L = localization.getString;
    if (!act) return '';
    if (act === 'fold') return L('fold');
    if (act === 'check') return L('check');
    if (act === 'call') return L('call');
    if (act === 'bet') return L('bet');
    if (act === 'raise') return L('raise');
    if (act === 'all_in') return L('all_in');
    return act;
  },

  // 计算人类当前可执行动作（独立场景：从登录页返回/切后台恢复时补齐）
  refreshValidActions: function () {
    var m = this.data.match;
    var actions = (m && m.actingSeat === this.data.humanSeat && !m.showdownResult)
      ? matchEngine.getValidActions(m, this.data.humanSeat) : [];
    // refresh() 已经下发过同一份动作列表与状态（人类回合走完 AI 后必定经过），
    // 这里再发一次等于白触发一轮视图层 diff；只在真正有变化时补齐。
    if (JSON.stringify(this.data.validActions) === JSON.stringify(actions) &&
        !this.data.showBetPicker && !this.data.busy) return;
    this.setData({ validActions: actions, showBetPicker: false, busy: false });
  },

  // ============ AI 行动循环 ============
  runAIIfNeeded: function () {
    var self = this;
    if (this._stopped) return;
    var m = this.data.match;
    if (!m) return;
    // 摊牌/对局结束：停止
    if (m.showdownResult || matchEngine.isMatchOver(m)) {
      this.onHandEnd();
      return;
    }
    if (m.actingSeat === -1) {
      // 不应发生，保险：推进阶段
      matchEngine.advancePhase(m);
      this.refresh();
      setTimeout(function () { self.runAIIfNeeded(); }, 300);
      return;
    }
    if (m.actingSeat === this.data.humanSeat) {
      this.refreshValidActions();
      return;
    }
    // AI 行动（refresh 已把 busy 置位，避免重复的跨线程下发）
    if (!this.data.busy) this.setData({ busy: true });
    setTimeout(function () {
      if (self._stopped) return;
      var mm = self.data.match;
      if (!mm) return;
      var seat = mm.actingSeat;
      if (seat === -1 || seat === self.data.humanSeat) {
        self.refresh();
        self.runAIIfNeeded();
        return;
      }
      var action = aiPlayer.chooseAction(mm, seat);
      if (!action) {
        self.runAIIfNeeded();
        return;
      }
      matchEngine.applyAction(mm, seat, action.type, action.amount);
      self.refresh();
      setTimeout(function () { self.runAIIfNeeded(); }, 280);
    }, 460); // AI 思考延迟：留得出眨眼，又不至于 8 家人慢慢磨
  },

  // ============ 人类动作 ============
  onActionTap: function (e) {
    var type = e.currentTarget.dataset.action;
    var m = this.data.match;
    if (!m || m.actingSeat !== this.data.humanSeat) return;
    if (type === 'bet' || type === 'raise') {
      var valid = this.data.validActions;
      var constraint = null;
      for (var i = 0; i < valid.length; i++) {
        if (valid[i].type === type) { constraint = valid[i]; break; }
      }
      if (!constraint) return;
      this.openBetPicker(type, constraint);
      return;
    }
    this.performHumanAction(type);
  },

  // 打开下注面板：按当前场景给出「合理的默认尺度 + 一组快捷尺度」
  openBetPicker: function (type, constraint) {
    var m = this.data.match;
    var L = localization.getString;
    var minTo = constraint.minTo;
    var maxTo = constraint.maxTo;
    var init = this.defaultBetTo(type, m, minTo, maxTo);
    var cur = m.currentBet || 0;
    var ctx;
    if (type === 'bet') {
      ctx = L('pot') + ' ' + fmtChips(m.pot);
    } else {
      ctx = L('match_facing') + ' ' + fmtChips(cur) + ' · ' + L('pot') + ' ' + fmtChips(m.pot);
    }
    this.setData({
      showBetPicker: true,
      betPickerType: type,
      betAmount: init,
      betAmountText: fmtChips(init),
      betPresets: this.buildBetPresets(type, m, minTo, maxTo),
      betLevelName: this.betLevelName(type, m),
      betContext: ctx,
      betMin: minTo,
      betMax: maxTo,
      betPotRatio: this.calcBetRatio(init, type, m),
      // 滑块按半 BB 走：既灵活又不会出现 17.43 这种读数
      betSliderStep: 0.5
    });
  },

  // 当前加注级别名称（翻前区分 开牌加注 / 3Bet / 4Bet / 5Bet）
  betLevelName: function (type, m) {
    var L = localization.getString;
    if (m.phase !== 'preflop') return type === 'bet' ? L('bet') : L('raise');
    // 翻前：按加注级别叫 Open / 3Bet / 4Bet / 5Bet
    var lv = m.raiseLevel || 0;
    if (lv <= 0) return L('match_open_raise');
    if (lv === 1) return '3Bet';
    if (lv === 2) return '4Bet';
    if (lv === 3) return '5Bet';
    return (lv + 2) + 'Bet';
  },

  // 默认尺度：翻前按加注级别取 2.5× / 3×，翻后下注取 2/3 池、加注取 3×
  defaultBetTo: function (type, m, minTo, maxTo) {
    var cur = m.currentBet || 0;
    var pot = m.pot || 1;
    var lv = m.raiseLevel || 0;
    var v;
    if (m.phase === 'preflop') {
      // 翻前一律按「上家注额的倍数」：开牌 2.5×、面对开牌 3×、面对 3Bet 2.5×
      v = cur * (lv <= 0 ? 2.5 : (lv === 1 ? 3 : 2.5));
    } else if (type === 'bet') {
      v = pot * 0.66;
    } else {
      v = cur * 3;
    }
    v = Math.round(v * 2) / 2;
    if (v < minTo) v = Math.ceil(minTo * 2) / 2;
    if (v > maxTo) v = maxTo;
    return v;
  },

  // 快捷尺度：翻后=池比，翻前=加注倍数（3Bet/4Bet 就是这么来的），末尾永远给全下
  buildBetPresets: function (type, m, minTo, maxTo) {
    var L = localization.getString;
    var pot = m.pot || 0;
    var cur = m.currentBet || 0;
    var lv = m.raiseLevel || 0;
    var list = [];
    // exact=true 用于「全下」：必须等于真实后手，不能被吸附成整数
    var push = function (label, value, exact) {
      var v = Number(value);
      if (!isFinite(v)) return;
      if (exact) {
        v = maxTo;
      } else {
        // 吸附到 0.5：牌桌下注只有整 BB / 半 BB，不出 68.806 这种数
        v = Math.round(v * 2) / 2;
        if (v > maxTo - 0.25) return;          // 贴近后手 ⇒ 交给「全下」档
        if (v < minTo) v = Math.ceil(minTo * 2) / 2;
        if (v > maxTo) return;
      }
      for (var k = 0; k < list.length; k++) {
        if (Math.abs(list[k].value - v) < 0.01) return; // 去重（尺度撞车时只留一个）
      }
      list.push({ label: label, value: v, amountText: fmtChips(v), isAllIn: !!exact });
    };

    if (m.phase === 'preflop') {
      if (lv <= 0) {
        push('2.5×', cur * 2.5);
        push('3×', cur * 3);
        push('4×', cur * 4);
      } else if (lv === 1) {
        // 面对开牌加注：3Bet 的常规尺度是 3× 上下
        push('3×', cur * 3);
        push('3.5×', cur * 3.5);
        push('4×', cur * 4);
      } else {
        // 面对 3Bet：4Bet 一般是 2.5–3×
        push('2.5×', cur * 2.5);
        push('3×', cur * 3);
        push('3.5×', cur * 3.5);
      }
    } else if (type === 'bet') {
      // 翻后下注：按底池比例
      push('⅓', pot / 3);
      push('½', pot / 2);
      push('¾', pot * 0.75);
      push('1×', pot);
    } else {
      // 翻后加注：按对手注额倍数，最后一档「池」= 跟注后再加一个底池
      push('2.5×', cur * 2.5);
      push('3×', cur * 3);
      push('池', cur + pot);
    }
    push(L('all_in'), maxTo, true);
    return list.slice(0, 5);
  },

  onBetSliderChange: function (e) {
    var v = parseFloat(e.detail.value);
    if (!isFinite(v)) return;
    // 吸附到 0.5 的整数倍，保留必要的一位小数，但不出现 17.43
    v = Math.round(v * 2) / 2;
    v = Math.min(Math.max(v, this.data.betMin), this.data.betMax);
    this.setData({
      betAmount: v,
      betAmountText: fmtChips(v),
      betPotRatio: this.calcBetRatio(v, this.data.betPickerType, this.data.match)
    });
  },

  // 下注额占底池的百分比（加注只算超出对手注额的部分，才是真实的池比）
  calcBetRatio: function (amount, type, m) {
    if (!m || !m.pot || m.pot <= 0) return 0;
    var delta = amount;
    if (type === 'raise') {
      delta = Math.max(0, amount - (m.currentBet || 0));
    }
    return Math.round(delta / m.pot * 100);
  },

  // 快捷尺度点击（面板里每个按钮带 data-value，直接是目标总额）
  onBetPreset: function (e) {
    var target = parseFloat(e.currentTarget.dataset.value);
    if (!isFinite(target)) return;
    var m = this.data.match;
    this.setData({
      betAmount: target,
      betAmountText: fmtChips(target),
      betPotRatio: this.calcBetRatio(target, this.data.betPickerType, m)
    });
  },

  onBetConfirm: function () {
    var type = this.data.betPickerType;
    var amount = this.data.betAmount;
    this.setData({ showBetPicker: false, betPickerType: '' });
    this.performHumanAction(type, amount);
  },

  onBetCancel: function () {
    this.setData({ showBetPicker: false, betPickerType: '', betPotRatio: 0 });
  },

  performHumanAction: function (type, amount) {
    var self = this;
    var m = this.data.match;
    if (!m || m.actingSeat !== this.data.humanSeat) return;

    // 记录本次行动到学习统计（在 applyAction 前，此时场景还是行动前的状态）
    this.recordActionToStorage(m, type);

    matchEngine.applyAction(m, this.data.humanSeat, type, amount);
    this.refresh();
    setTimeout(function () { self.runAIIfNeeded(); }, 400);
  },

  // 把人类行动存入学习统计（复用 practice.js 的格式）
  recordActionToStorage: function (m, type) {
    try {
      var seat = this.data.humanSeat;
      var p = m.players[seat];
      if (!p || !p.hand) return;
      var toCall = m.currentBet - p.currentBet;
      var posObj = matchEngine.mapToGtoPosition(p.position);
      var myCommit = (p.position === 'SB' ? matchEngine.SB_AMOUNT : (p.position === 'BB' ? matchEngine.BB_AMOUNT : 0));
      var raiseLevel = m.raiseLevel || 0;
      var facingBet;
      if (m.phase === 'preflop') {
        facingBet = raiseLevel > 0 && m.currentBet > myCommit + 0.01;
      } else {
        facingBet = toCall > 0;
      }
      var scene = {
        playerHand: p.hand,
        communityCards: m.communityCards,
        playerPosition: posObj,
        phase: pokerModels.GamePhase.fromString(m.phase) || pokerModels.GamePhase.PREFLOP,
        facingBet: facingBet,
        potSize: m.pot,
        betToCall: toCall,
        raiseLevel: raiseLevel,
        opponentAction: null,
        scenarioType: null
      };
      var gtoStrategy = gtoEngine.getStrategy(scene);
      if (!gtoStrategy || gtoStrategy.length === 0) return;

      // evaluatePlayerAction 比对玩家行动 vs GTO 最佳行动
      var result = gtoEngine.evaluatePlayerAction(type, gtoStrategy);
      var handTier = gtoEngine.getHandTier(p.hand);

      storage.savePracticeResult({
        phase: scene.phase.rawValue,
        position: posObj.rawValue || p.position,
        playerAction: type,
        gtoAction: gtoStrategy[0] ? gtoStrategy[0].move : '',
        isCorrect: result ? result.isCorrect : false,
        evLoss: result ? result.evLoss : 0,
        score: result ? result.score : 0,
        handTier: handTier ? (handTier.displayKey || null) : null,
        potSize: m.pot,
        betToCall: toCall,
        facingBet: facingBet,
        playerHand: p.hand,
        communityCards: m.communityCards,
        actionLine: m.actionLog || [],
        raiseLevel: raiseLevel
      });
    } catch (e) {
      console.warn('recordActionToStorage failed:', e);
    }
  },

  // ============ 一手结束（内嵌展示，无弹窗） ============
  onHandEnd: function () {
    var self = this;
    var m = this.data.match;
    if (!m) return;
    this.setData({ busy: false });

    // 摊牌结果：内嵌展示胜者横幅
    if (m.showdownResult) {
      var winners = [];
      var winnerTexts = [];
      for (var i = 0; i < m.showdownResult.length; i++) {
        var r = m.showdownResult[i];
        if (r.isWinner) {
          var name = r.seat === 0 ? localization.getString('you') : m.players[r.seat].name;
          winners.push({ seat: r.seat, name: name, amount: fmtChips(r.won) });
          winnerTexts.push(name + ' +' + fmtChips(r.won));
        }
      }
      // 构建详细快照（打到哪一步记录哪一步：我的手牌、各街公共牌、各街行动、摊牌手牌）
      var detail = this.buildHandDetail(m, winners);
      // 快照到「每手牌输赢记录」（与行动记录分离，累计保留）
      this._handResults = this._handResults || [];
      this._handResults.push(detail);
      if (this._handResults.length > 50) this._handResults.shift();

      this.setData({
        handEnded: true,
        winners: winners,
        winnerBanner: winnerTexts.join(' · '),
        'table.handResults': this._handResults
      });
    } else {
      // 无摊牌结果（安全兜底）
      this.setData({ handEnded: true, winnerBanner: '' });
    }

    // 对局结束检测
    if (matchEngine.isMatchOver(m)) {
      clearTimeout(this._autoNextTimer);
      var alive = -1;
      for (var k = 0; k < matchEngine.NUM_SEATS; k++) {
        if (m.players[k].stack > 0) alive = k;
      }
      this.setData({
        matchOver: true,
        matchOverSummary: alive === 0 ? localization.getString('you_win_match') : localization.getString('you_lose_match')
      });
      this.saveMatchState();
      return;
    }

    this.saveMatchState();

    // 自动下一手（真实牌桌节奏）；全下跑马这一手多留一会儿，方便看清发完的公牌与结果
    this._autoNextTimer = setTimeout(function () {
      if (self._stopped) return;
      self.onNextHand();
    }, m.ranOut ? AUTO_NEXT_DELAY_RUNOUT : AUTO_NEXT_DELAY);
  },

  // 下一手（手动或自动触发）
  onNextHand: function () {
    var self = this;
    var m = this.data.match;
    if (!m) return;
    clearTimeout(this._autoNextTimer);
    this.setData({ handEnded: false, winners: [], winnerBanner: '' });
    matchEngine.startHand(m);
    this.refresh();
    setTimeout(function () { self.runAIIfNeeded(); }, 300);
  },

  // 右侧抽屉：当前手行动记录
  onToggleActionLog: function () {
    var open = !this.data.showActionLog;
    this.setData({ showActionLog: open, rightTab: open ? 'log' : this.data.rightTab });
  },

  // 顶栏「对手」入口：直接打开对手风格标签页
  onOpenOpponents: function () {
    this.setData({
      showActionLog: true,
      rightTab: 'opp',
      opponents: this.buildOpponents(this.data.match)
    });
  },

  // 右侧抽屉内切换「行动记录 / 对手风格」
  onSwitchRightTab: function (e) {
    var tab = (e.currentTarget.dataset.tab === 'opp') ? 'opp' : 'log';
    if (tab === this.data.rightTab) return;
    var patch = { rightTab: tab };
    if (tab === 'opp') patch.opponents = this.buildOpponents(this.data.match);
    this.setData(patch);
  },
  // 左侧抽屉：每手牌输赢记录
  onToggleHandLog: function () {
    this.setData({ showHandLog: !this.data.showHandLog });
  },

  // 重置对局（恢复 100BB）
  // 规则：看 1 次激励视频广告 = 重置 1 局，不限制次数，不消耗积分
  onResetMatch: function () {
    var self = this;
    var L = localization.getString;
    // 防连点：400ms 内忽略重复点击，避免叠加多个弹窗
    if (this._resetAskTs && Date.now() - this._resetAskTs < 400) return;
    this._resetAskTs = Date.now();
    if (this._adShowing) return;

    wx.showModal({
      title: L('reset_match'),
      content: L('match_reset_ad_confirm'),
      confirmText: L('match_reset_ad_btn'),
      cancelText: L('cancel'),
      success: function (res) {
        if (!res.confirm) return;
        self.watchAdAndReset();
      }
    });
  },

  // 拉取激励视频，完整看完后重置对局
  watchAdAndReset: function () {
    var self = this;
    var L = localization.getString;
    if (this._adShowing) return;
    this._adShowing = true;

    rewardedAd.show(config.rewardedVideoAdUnitId).then(function (res) {
      self._adShowing = false;
      if (!res || !res.isEnded) {
        wx.showToast({ title: L('match_reset_ad_unfinished'), icon: 'none' });
        return;
      }
      clearTimeout(self._autoNextTimer);
      var m = self.data.match;
      if (!m) return;
      matchEngine.resetMatch(m);
      self._handResults = [];
      self.setData({
        handEnded: false,
        matchOver: false,
        winners: [],
        winnerBanner: '',
        showActionLog: false,
        showHandLog: false,
        showDetail: false,
        currentDetail: null
      });
      self.refresh();
      setTimeout(function () { self.runAIIfNeeded(); }, 300);
      wx.showToast({ title: L('match_reset_done'), icon: 'success' });
    }).catch(function (err) {
      self._adShowing = false;
      if (err && err.errMsg === 'ad_busy') return;
      wx.showToast({ title: L('ad_load_fail'), icon: 'none' });
    });
  },

  // 查看某手牌详情（点击左侧列表项）
  onShowHandDetail: function (e) {
    var idx = e.currentTarget.dataset.idx;
    var list = this.data.table.handResults;
    if (idx == null || !list || !list[idx]) return;
    this.setData({ currentDetail: list[idx], showDetail: true });
  },
  onCloseDetail: function () {
    this.setData({ showDetail: false });
  },

  onShareAppMessage: function () {
    return { title: localization.getString('share_title'), path: '/pages/match/match' };
  },
  onShareTimeline: function () {
    return { title: localization.getString('share_title') };
  }
});
