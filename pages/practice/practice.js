// practice.js
// 策略训练页面 - 专业增强版
// 支持多种训练模式、EV分解、平衡度评估、范围分析

var pokerModels = require('../../utils/pokerModels');
var localization = require('../../utils/localization');
var gtoEngine = require('../../utils/gtoEngine');
var sceneGenerator = require('../../utils/sceneGenerator');
var storage = require('../../utils/storage');
var handEvaluator = require('../../utils/handEvaluator');
var config = require('../../config');

var PracticePhaseOption = pokerModels.PracticePhaseOption;
var StackDepth = pokerModels.StackDepth;
var StrategyAction = pokerModels.StrategyAction;
var GamePhase = pokerModels.GamePhase;
var Position = pokerModels.Position;

Page({
  data: {
    // 场景数据
    scene: null,
    gtoStrategy: [],
    showResult: false,
    showBetPicker: false,
    result: null,
    playerAction: null,
    betSizeOptions: [],
    customBetInput: '',
    showCustomBetInput: false,

    // 显示数据
    handCards: [],
    boardCards: [],
    actionHistory: '',
    currentDecision: '',
    potDisplay: '',
    phaseDisplay: '',
    positionDisplay: '',
    scenarioTypeDisplay: '',
    boardTextureDisplay: '',
    handString: '',
    handCategory: '',

    // 手牌分析
    handTierDisplay: '',
    handStrengthDisplay: '',
    madeHandDisplay: '',
    handStrengthPercent: 0,
    equityDisplay: '',
    equityPercent: 0,
    inRangeDisplay: '',
    rangeRankDisplay: '',
    drawsDisplay: '',
    drawsList: [],

    // 结果数据
    isCorrect: false,
    score: 0,
    evLoss: 0,
    playerEV: 0,
    bestEV: 0,
    balanceScore: 0,
    exploitability: 0,
    balanceLevel: '',
    reasoning: '',
    alternativeActions: [],
    evBreakdown: null,

    // 设置
    showEVDetails: true,
    showHandStrength: true,
    showAdvancedAnalysis: true,
    autoNext: false,
    currentStreak: 0,
    difficulty: 'normal',

    // 训练模式
    mode: 'quick',
    modeTitle: '',

    // 广告
    adUnitId: config.bannerAdUnitId || '',
    // 练习页解析解锁广告：使用独立开关，避免与积分激励视频广告位互相影响
    rewardedVideoAdUnitId: (config.practiceAnalysisAd && config.practiceAnalysisAd.adUnitId) || '',
    adEnabled: false,
    analysisUnlocked: true,
    fullReasoning: '',

    // 国际化文本
    texts: {}
  },

  onLoad: function (options) {
    var mode = options.mode || 'quick';
    this.setData({ mode: mode });
    this.setData({
      adEnabled: !!(config.practiceAnalysisAd && config.practiceAnalysisAd.enabled && config.practiceAnalysisAd.adUnitId)
    });
    this.loadSettings();
    this.loadTexts();
    this.loadStreak();
    this.generateNewScene();
  },

  onShow: function () {
    var settings = storage.getSettings();
    this.setData({
      showEVDetails: settings.showEV !== false,
      showHandStrength: settings.showHandStrength !== false,
      autoNext: settings.autoNext === true,
      difficulty: settings.difficulty || 'normal'
    });
    this.loadTexts();
    // 顶部导航栏标题跟随语言切换
    wx.setNavigationBarTitle({ title: localization.getString('practice') });
    if (this.data.scene) {
      this.refreshSceneDisplay();
    }
  },

  loadTexts: function () {
    var L = localization.getString;
    this.setData({
      texts: {
        your_hand: L('your_hand'),
        hand_strength: L('hand_strength'),
        hand_class_label: L('hand_class_label'),
        strength_short: L('strength_short'),
        hand_tier: L('hand_tier'),
        hand_category: L('hand_category'),
        community_cards: L('community_cards'),
        board_texture: L('board_texture'),
        fold: L('fold'),
        call: L('call'),
        raise: L('raise'),
        check: L('check'),
        bet: L('bet'),
        all_in: L('all_in'),
        select_bet_size: L('select_bet_size'),
        custom_size: L('custom_size'),
        custom_size_hint: L('custom_size_hint'),
        invalid_amount: L('invalid_amount'),
        confirm: L('confirm'),
        one_half_x_pot: L('one_half_x_pot'),
        cancel: L('cancel'),
        correct: L('correct'),
        incorrect: L('incorrect'),
        score: L('score'),
        ev_loss: L('ev_loss'),
        avg_ev_loss: L('avg_ev_loss'),
        gto_recommendation: L('gto_recommendation'),
        gto_frequency: L('gto_frequency'),
        optimal_play: L('optimal_play'),
        your_play: L('your_play'),
        analysis: L('analysis'),
        advanced_analysis: L('advanced_analysis'),
        next_hand: L('next_hand'),
        loading: L('loading'),
        pot: L('pot'),
        pot_size: L('pot_size'),
        units: L('units'),
        select_your_action: L('select_your_action'),
        action_history: L('action_history'),
        stack_depth: L('stack_depth'),
        effective_stack: L('effective_stack'),
        // 新增专业术语
        balance_score: L('balance_score'),
        exploitability: L('exploitability'),
        ev_breakdown: L('ev_breakdown'),
        value_ev: L('value_ev'),
        fold_ev: L('fold_ev'),
        bluff_ev: L('bluff_ev'),
        defense_ev: L('defense_ev'),
        pot_odds: L('pot_odds'),
        equity: L('equity'),
        in_range: L('in_range'),
        range_rank: L('range_rank'),
        draws: L('draws'),
        outs: L('outs'),
        hand_string: L('hand_string'),
        current_streak: L('current_streak'),
        made_hand: L('made_hand'),
        scenario_type: L('scenario_type'),
        difficulty: L('difficulty'),
        ad_video_unlock: L('ad_video_unlock'),
        ad_video_desc: L('ad_video_desc'),
        ad_video_unfinished: L('ad_video_unfinished'),
        ad_load_fail: L('ad_load_fail'),
        ad_reward_thanks: L('ad_reward_thanks'),
        watch: L('watch'),
        legal_virtual: L('legal_virtual')
      },
      modeTitle: this.getModeTitle()
    });
  },

  getModeTitle: function () {
    var L = localization.getString;
    var mode = this.data.mode;
    switch (mode) {
      case 'position': return L('mode_position_training');
      case 'phase': return L('mode_phase_training');
      case 'scenario': return L('mode_scenario_training');
      default: return L('mode_quick_practice');
    }
  },

  loadSettings: function () {
    var settings = storage.getSettings();
    this.setData({
      showEVDetails: settings.showEV !== false,
      showHandStrength: settings.showHandStrength !== false,
      showAdvancedAnalysis: settings.showAdvancedAnalysis !== false,
      autoNext: settings.autoNext === true,
      difficulty: settings.difficulty || 'normal'
    });
  },

  loadStreak: function () {
    var stats = storage.getStatistics();
    this.setData({ currentStreak: stats.currentStreak || 0 });
  },

  generateNewScene: function () {
    var settings = storage.getSettings();
    var phaseOption = PracticePhaseOption.fromString(settings.practicePhase) || PracticePhaseOption.MIXED;
    var stackDepth = StackDepth.fromString(settings.stackDepth) || StackDepth.DEEP;

    var config = { phaseOption: phaseOption, stackDepth: stackDepth };
    if (this.data.mode === 'phase') {
      if (settings.practicePhase === 'preflop_only') {
        config.phaseOption = PracticePhaseOption.PREFLOP_ONLY;
      } else if (settings.practicePhase === 'postflop_only') {
        config.phaseOption = PracticePhaseOption.POSTFLOP_ONLY;
      }
    }
    if (this.data.mode === 'postflop') {
      // 翻牌后专训：只生成翻牌/转牌/河牌场景
      config.phaseOption = PracticePhaseOption.POSTFLOP_ONLY;
    }
    if (this.data.mode === '3bet') {
      // 3-bet对抗：翻牌前且对手必加注，考验防守与反加
      config.phaseOption = PracticePhaseOption.PREFLOP_ONLY;
      config.forceRaise = true;
    }

    var scene = sceneGenerator.generateScene(config);

    this.setData({
      scene: scene,
      gtoStrategy: [],
      showResult: false,
      showBetPicker: false,
      result: null,
      playerAction: null,
      betSizeOptions: [],
      reasoning: '',
      fullReasoning: '',
      analysisUnlocked: true,
      alternativeActions: [],
      evBreakdown: null
    });
    this.refreshSceneDisplay();
  },

  refreshSceneDisplay: function () {
    var self = this;
    var scene = this.data.scene;
    if (!scene) return;
    var L = localization.getString;

    var phaseDisplay = L(scene.phase.displayKey);
    var positionDisplay = scene.playerPosition.rawValue;
    var potDisplay = scene.potSize + ' ' + L('units');

    var scenarioType = gtoEngine.getScenarioType ? gtoEngine.getScenarioType(scene) : 'single_raised_pot';
    var scenarioTypeDisplay = L('scene_' + scenarioType) || scenarioType;

    // 牌面结构分析
    var boardTextureDisplay = '';
    var boardTextureInfo = null;
    if (scene.communityCards.length >= 3 && gtoEngine.analyzeBoardTexture) {
      boardTextureInfo = gtoEngine.analyzeBoardTexture(scene.communityCards);
      var textureKey = 'texture_' + boardTextureInfo.type;
      boardTextureDisplay = L(textureKey) || boardTextureInfo.type;
    }

    // 格式化手牌
    var handCards = [];
    for (var i = 0; i < scene.playerHand.length; i++) {
      handCards.push(self.formatCard(scene.playerHand[i]));
    }
    var boardCards = [];
    for (var j = 0; j < scene.communityCards.length; j++) {
      boardCards.push(self.formatCard(scene.communityCards[j]));
    }

    var actionHistory = self.buildActionHistory(scene);
    var currentDecision = L('select_your_action');
    var raiseActionDisplay = self.getRaiseActionDisplay(scene);
    var actionLineDisplay = self.buildActionLineText(scene);

    var betToCallDisplay = scene.betToCall > 0 ? scene.betToCall + ' ' + L('units') : '';

    // 手牌综合分析
    var handTier = gtoEngine.getHandTier(scene.playerHand);
    var handTierDisplay = L(handTier.displayKey);
    var handString = pokerModels.handRankString(scene.playerHand);

    // 手牌子分类
    var handCategory = '';
    if (gtoEngine.getHandSubTier) {
      var subTierKey = gtoEngine.getHandSubTier(scene.playerHand, scene.communityCards);
      handCategory = L(subTierKey) || subTierKey;
    }

    // 手牌强度与胜率
    var strength = gtoEngine.calculateHandStrength(scene.playerHand, scene.communityCards);
    var equity = gtoEngine.estimateEquity(scene.playerHand, scene.communityCards);
    var handStrengthDisplay = '';
    if (this.data.showHandStrength) {
      // 这两个是不同维度的指标：handTier 只看起手两张牌（翻前分级），
      // strength 才看公共牌后的实际牌力。原先写成「强手牌 (0%)」并列，读起来自相矛盾
      // （AQ 在 T92 的翻牌上：起手是强牌，当前强度确实接近 0）。
      handStrengthDisplay = handTierDisplay + ' · ' + L('strength_short') + ' ' + Math.round(strength * 100) + '%';
    }

    // 范围分析
    var inRangeDisplay = '';
    var rangeRankDisplay = '';
    if (gtoEngine.isHandInRange) {
      var scenario = scene.facingBet ? 'open' : 'open';
      if (scene.playerPosition === Position.BB && !scene.facingBet) scenario = 'bb_defense';
      var inRange = gtoEngine.isHandInRange(scene.playerHand, scene.playerPosition, scenario);
      inRangeDisplay = inRange ? L('yes') : L('no');
      if (inRange && gtoEngine.getHandRankInRange) {
        var rank = gtoEngine.getHandRankInRange(scene.playerHand, scene.playerPosition, scenario);
        rangeRankDisplay = Math.round(rank * 100) + '%';
      }
    }

    // 听牌分析
    var drawsDisplay = '';
    var drawsList = [];
    if (scene.communityCards.length > 0 && gtoEngine.evaluateDraws) {
      var draws = gtoEngine.evaluateDraws(scene.playerHand, scene.communityCards);
      if (draws.flushDraw) {
        drawsList.push({ name: L('flush_draw'), outs: draws.flushDrawOuts });
      }
      if (draws.oesd) {
        drawsList.push({ name: L('oesd'), outs: draws.straightDrawOuts });
      } else if (draws.gutshot) {
        drawsList.push({ name: L('gutshot'), outs: draws.straightDrawOuts });
      }
      if (drawsList.length > 0) {
        var names = [];
        for (var d = 0; d < drawsList.length; d++) {
          names.push(drawsList[d].name + ' (' + drawsList[d].outs + ' outs)');
        }
        drawsDisplay = names.join(' · ');
      } else {
        drawsDisplay = L('no_draw');
      }
    }

    // 当前牌型识别（手牌 + 公共牌组成的最佳5张牌）
    var madeHandDisplay = '';
    if (scene.communityCards.length >= 3) {
      var allCards = scene.playerHand.concat(scene.communityCards);
      var evaluation = handEvaluator.evaluateHand(allCards);
      madeHandDisplay = L(evaluation.rank.displayKey);
    }

    this.setData({
      phaseDisplay: phaseDisplay,
      positionDisplay: positionDisplay,
      potDisplay: potDisplay,
      scenarioTypeDisplay: scenarioTypeDisplay,
      boardTextureDisplay: boardTextureDisplay,
      handCards: handCards,
      boardCards: boardCards,
      actionHistory: actionHistory,
      actionLineDisplay: actionLineDisplay,
      raiseActionDisplay: raiseActionDisplay,
      currentDecision: currentDecision,
      handStrengthDisplay: handStrengthDisplay,
      handTierDisplay: handTierDisplay,
      handString: handString,
      handCategory: handCategory,
      handStrengthPercent: Math.round(strength * 100),
      equityDisplay: Math.round(equity * 100) + '%',
      equityPercent: Math.round(equity * 100),
      inRangeDisplay: inRangeDisplay,
      rangeRankDisplay: rangeRankDisplay,
      drawsDisplay: drawsDisplay,
      drawsList: drawsList,
      madeHandDisplay: madeHandDisplay,
      'scene.betToCallDisplay': betToCallDisplay
    });
  },

  formatCard: function (card) {
    var isRed = card.suit.isRed;
    return {
      display: card.rank.display + card.suit.symbol,
      isRed: isRed,
      cardClass: isRed ? 'card-red' : 'card-black'
    };
  },

  buildActionHistory: function (scene) {
    var self = this;
    var L = localization.getString;
    var parts = [];
    var line = scene.actionLine || [];
    for (var i = 0; i < line.length; i++) {
      var step = line[i];
      var actDisplay = self.getMoveDisplay(step.action);
      var text = step.pos + ' ' + actDisplay;
      if (step.amount > 0) text += ' ' + step.amount + 'BB';
      parts.push(text);
    }
    parts.push(L('you'));
    return parts.join('  →  ');
  },

  // 行动线文本（错题/详情复用）
  buildActionLineText: function (scene) {
    return this.buildActionHistory(scene);
  },

  // 根据场景计算加注按钮显示（3bet/4bet/5bet）
  getRaiseActionDisplay: function (scene) {
    var L = localization.getString;
    if (scene.phase === GamePhase.PREFLOP && scene.facingBet) {
      var level = scene.raiseLevel || 1;
      if (level >= 3) return L('5bet');
      if (level === 2) return L('4bet');
      return L('3bet');
    }
    return L('raise');
  },

  onActionTap: function (e) {
    var action = e.currentTarget.dataset.action;
    if (action === 'bet' || action === 'raise') {
      this.setData({ playerAction: action });
      this.showBetSizePicker(action === 'raise');
      return;
    }
    // 3bet/4bet/5bet 直接提交（翻牌前加注层级）
    if (action === '3bet' || action === '4bet' || action === '5bet') {
      var raiseAction = StrategyAction.fromString(action);
      if (raiseAction) this.evaluateAction(raiseAction);
      return;
    }
    var strategyAction = StrategyAction.fromString(action);
    if (strategyAction) {
      this.evaluateAction(strategyAction);
    }
  },

  showBetSizePicker: function (isRaise) {
    var L = localization.getString;
    var scene = this.data.scene;
    var pot = scene.potSize;

    // 翻牌前面对加注：加注尺寸基于当前注额的倍数（3bet/4bet/5bet）
    if (scene.phase === GamePhase.PREFLOP && scene.facingBet) {
      var line = scene.actionLine || [];
      var lastStep = line[line.length - 1];
      var currentBet = lastStep && lastStep.amount > 0 ? lastStep.amount : scene.betToCall;
      var myCommit = 0;
      if (scene.playerPosition === Position.SB) myCommit = 0.5;
      else if (scene.playerPosition === Position.BB) myCommit = 1;
      var level = scene.raiseLevel || 1;
      var mults = level === 1 ? [2.5, 3, 3.5, 4] : (level === 2 ? [2.2, 2.4, 2.6, 2.8] : [2, 2.2, 2.5, 3]);
      var label = level === 1 ? L('3bet') : (level === 2 ? L('4bet') : L('5bet'));
      var options = [];
      for (var i = 0; i < mults.length; i++) {
        var total = Math.round(currentBet * mults[i] * 10) / 10;
        var toPay = Math.max(0, Math.round((total - myCommit) * 10) / 10);
        options.push({
          size: total,
          display: label + ' ' + mults[i] + 'x  (' + toPay + ' ' + L('units') + ')',
          amount: toPay,
          actionKey: level === 1 ? '3bet' : (level === 2 ? '4bet' : '5bet')
        });
      }
      options.push({ size: -1, display: L('all_in'), amount: -1, actionKey: 'all-in' });
      // 自定义加注尺寸
      options.push({ size: 0, display: L('custom_size'), amount: 0, actionKey: label, isCustom: true });
      this.setData({
        showBetPicker: true,
        showCustomBetInput: false,
        betSizeOptions: options
      });
      return;
    }

    // 翻牌后（或翻牌前无人加注的开牌）：基于底池比例
    var options2 = [
      { size: 0.33, display: L('one_third_pot') + ' (' + Math.round(pot * 0.33) + ')', amount: Math.round(pot * 0.33), actionKey: isRaise ? 'raise' : 'bet' },
      { size: 0.5, display: L('half_pot') + ' (' + Math.round(pot * 0.5) + ')', amount: Math.round(pot * 0.5), actionKey: isRaise ? 'raise' : 'bet' },
      { size: 0.66, display: L('two_thirds_pot') + ' (' + Math.round(pot * 0.66) + ')', amount: Math.round(pot * 0.66), actionKey: isRaise ? 'raise' : 'bet' },
      { size: 0.75, display: L('three_quarter_pot') + ' (' + Math.round(pot * 0.75) + ')', amount: Math.round(pot * 0.75), actionKey: isRaise ? 'raise' : 'bet' },
      { size: 1.0, display: L('full_pot') + ' (' + pot + ')', amount: pot, actionKey: isRaise ? 'raise' : 'bet' },
      { size: 1.5, display: L('one_half_x_pot') + ' (' + Math.round(pot * 1.5) + ')', amount: Math.round(pot * 1.5), actionKey: isRaise ? 'raise' : 'bet' },
      { size: -1, display: L('all_in'), amount: -1, actionKey: 'all-in' },
      { size: 0, display: L('custom_size'), amount: 0, actionKey: isRaise ? 'raise' : 'bet', isCustom: true }
    ];
    this.setData({
      showBetPicker: true,
      showCustomBetInput: false,
      betSizeOptions: options2
    });
  },

  // 点击"自定义"展开输入框
  onCustomBetTap: function () {
    this.setData({ showCustomBetInput: true });
  },

  onCustomBetInput: function (e) {
    this.setData({ customBetInput: e.detail.value });
  },

  // 确认自定义尺寸
  onCustomBetConfirm: function () {
    var L = localization.getString;
    var val = parseFloat(this.data.customBetInput);
    if (!val || val <= 0) {
      wx.showToast({ title: L('invalid_amount'), icon: 'none' });
      return;
    }
    var option = null;
    var opts = this.data.betSizeOptions;
    for (var i = 0; i < opts.length; i++) {
      if (opts[i].isCustom) { option = opts[i]; break; }
    }
    if (!option) return;
    var strategyAction = StrategyAction.fromString(option.actionKey || this.data.playerAction);
    if (strategyAction) {
      this.evaluateAction(strategyAction);
    }
  },

  onBetSizeSelected: function (e) {
    var index = e.currentTarget.dataset.index;
    var option = this.data.betSizeOptions[index];

    if (option.isCustom) {
      this.onCustomBetTap();
      return;
    }
    if (option.size === -1) {
      this.evaluateAction(StrategyAction.ALL_IN);
    } else {
      var strategyAction = StrategyAction.fromString(option.actionKey || this.data.playerAction);
      if (strategyAction) {
        this.evaluateAction(strategyAction);
      }
    }
  },

  cancelBetSize: function () {
    this.setData({
      showBetPicker: false,
      playerAction: null
    });
  },

  // 观看激励视频解锁完整专家解析
  onWatchVideo: function () {
    if (!this.data.adEnabled) return;
    var that = this;

    if (!this.rewardedVideoAd) {
      this.rewardedVideoAd = wx.createRewardedVideoAd({
        adUnitId: this.data.rewardedVideoAdUnitId
      });

      this.rewardedVideoAd.onClose(function (res) {
        if (res && res.isEnded) {
          that.unlockAnalysis();
        } else {
          wx.showToast({
            title: that.data.texts.ad_video_unfinished,
            icon: 'none'
          });
        }
      });

      this.rewardedVideoAd.onError(function () {
        wx.showToast({
          title: that.data.texts.ad_load_fail,
          icon: 'none'
        });
      });
    }

    this.rewardedVideoAd.show().catch(function () {
      // 广告未就绪时先加载再展示
      that.rewardedVideoAd.load()
        .then(function () {
          that.rewardedVideoAd.show();
        })
        .catch(function () {
          wx.showToast({
            title: that.data.texts.ad_load_fail,
            icon: 'none'
          });
        });
    });
  },

  // 解锁完整解析
  unlockAnalysis: function () {
    this.setData({
      analysisUnlocked: true,
      reasoning: this.data.fullReasoning
    });
    wx.showToast({
      title: this.data.texts.ad_reward_thanks,
      icon: 'success'
    });
  },

  evaluateAction: function (playerAction) {
    var scene = this.data.scene;
    var gtoStrategy = gtoEngine.getStrategy(scene);

    var result;
    var reasoning = '';
    var alternativeActions = [];

    // 使用带难度的评估
    if (gtoEngine.evaluatePlayerActionWithDifficulty) {
      result = gtoEngine.evaluatePlayerActionWithDifficulty(playerAction, gtoStrategy, this.data.difficulty);
    } else {
      result = gtoEngine.evaluatePlayerAction(playerAction, gtoStrategy);
    }
    reasoning = result.reasoning || '';
    alternativeActions = result.alternativeActions || [];

    // 激励视频广告启用时，专家解析默认以摘要形式展示，观看视频后解锁完整内容
    var fullReasoning = reasoning;
    var analysisUnlocked = true;
    if (this.data.adEnabled) {
      analysisUnlocked = false;
      if (reasoning.length > 80) {
        reasoning = reasoning.substring(0, 80) + '…';
      }
    }

    // EV分解
    var evBreakdown = null;
    if (gtoEngine.breakdownEV && this.data.showAdvancedAnalysis) {
      var equity = gtoEngine.estimateEquity(scene.playerHand, scene.communityCards);
      evBreakdown = gtoEngine.breakdownEV(scene, playerAction, equity);
      evBreakdown.valueEVDisplay = evBreakdown.valueEV.toFixed(2);
      evBreakdown.foldEVDisplay = evBreakdown.foldEV.toFixed(2);
      evBreakdown.bluffEVDisplay = evBreakdown.bluffEV.toFixed(2);
      evBreakdown.defenseEVDisplay = evBreakdown.defenseEV.toFixed(2);
      evBreakdown.totalEVDisplay = evBreakdown.totalEV.toFixed(2);
      evBreakdown.potOddsDisplay = evBreakdown.potOdds > 0 ? Math.round(evBreakdown.potOdds * 100) + '%' : '-';
    }

    // 平衡度等级
    var balanceLevel = '';
    if (result.balanceScore >= 80) balanceLevel = localization.getString('balance_excellent');
    else if (result.balanceScore >= 60) balanceLevel = localization.getString('balance_good');
    else if (result.balanceScore >= 40) balanceLevel = localization.getString('balance_fair');
    else balanceLevel = localization.getString('balance_poor');

    var handTier = gtoEngine.getHandTier(scene.playerHand);
    storage.savePracticeResult({
      phase: scene.phase.rawValue,
      position: scene.playerPosition.rawValue,
      playerAction: playerAction.rawValue,
      gtoAction: gtoStrategy[0] ? gtoStrategy[0].move : '',
      isCorrect: result.isCorrect,
      evLoss: result.evLoss,
      score: result.score,
      handTier: handTier.displayKey,
      potSize: scene.potSize,
      betToCall: scene.betToCall,
      facingBet: scene.facingBet,
      balanceScore: result.balanceScore,
      playerHand: scene.playerHand,
      communityCards: scene.communityCards,
      actionLine: scene.actionLine || [],
      raiseLevel: scene.raiseLevel || 0
    });

    var settings = storage.getSettings();
    if (settings.soundEnabled) {
      wx.vibrateShort();
    }
    if (settings.hapticEnabled) {
      wx.vibrateShort({ type: 'medium' });
    }

    var newStreak = result.isCorrect ? this.data.currentStreak + 1 : 0;

    this.setData({
      showResult: true,
      showBetPicker: false,
      result: result,
      playerAction: playerAction,
      isCorrect: result.isCorrect,
      score: Math.round(result.score),
      evLoss: result.evLoss.toFixed(2),
      playerEV: result.playerEV.toFixed(2),
      bestEV: result.bestEV.toFixed(2),
      balanceScore: result.balanceScore,
      exploitability: result.exploitability,
      balanceLevel: balanceLevel,
      gtoStrategy: this.formatGtoStrategy(gtoStrategy),
      reasoning: reasoning,
      fullReasoning: fullReasoning,
      analysisUnlocked: analysisUnlocked,
      alternativeActions: alternativeActions,
      evBreakdown: evBreakdown,
      currentStreak: newStreak
    });

    if (this.data.autoNext && result.isCorrect) {
      var self = this;
      // 记下句柄：用户在这 2 秒里返回上一页时要在 onUnload 清掉，
      // 否则回调会在已销毁的页面上跑 generateNewScene → setData 报 "page not ready"
      if (this._autoNextTimer) clearTimeout(this._autoNextTimer);
      this._autoNextTimer = setTimeout(function () {
        self._autoNextTimer = null;
        self.generateNewScene();
      }, 2000);
    }
  },

  onUnload: function () {
    if (this._autoNextTimer) {
      clearTimeout(this._autoNextTimer);
      this._autoNextTimer = null;
    }
  },

  formatGtoStrategy: function (strategies) {
    var self = this;
    var L = localization.getString;
    var formatted = [];
    for (var i = 0; i < strategies.length; i++) {
      var s = strategies[i];
      formatted.push({
        move: s.move,
        moveDisplay: self.getMoveDisplay(s.move),
        freq: s.freq,
        freqDisplay: Math.round(s.freq * 100) + '%',
        freqPercent: Math.round(s.freq * 100),
        ev: s.ev,
        evDisplay: s.ev.toFixed(2),
        descriptionKey: s.descriptionKey,
        description: L(s.descriptionKey),
        isBest: i === 0
      });
    }
    return formatted;
  },

  getMoveDisplay: function (move) {
    var L = localization.getString;
    switch (move) {
      case 'fold': return L('fold');
      case 'check': return L('check');
      case 'call': return L('call');
      case 'limp': return L('call');
      case 'bet': return L('bet');
      case 'raise': return L('raise');
      case 'all_in': return L('all_in');
      case 'raise25': return L('raise') + ' 2.5x';
      case 'raise20': return L('raise') + ' 2x';
      case '3bet': return L('3bet');
      case '4bet': return L('4bet');
      case '5bet': return L('5bet');
      case 'bet75': return L('three_quarter_pot');
      case 'bet50': return L('half_pot');
      case 'bet33': return L('one_third_pot');
      case 'bet100': return L('full_pot');
      default: return move;
    }
  },

  nextScene: function () {
    this.generateNewScene();
  },

  // 分享给好友
  onShareAppMessage: function () {
    return { title: localization.getString('share_title'), path: '/pages/home/home' };
  },

  // 分享到朋友圈
  onShareTimeline: function () {
    return { title: localization.getString('share_title') };
  }
});
