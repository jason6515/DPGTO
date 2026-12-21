// weakness.js
// 错题回顾页面 - 分析薄弱环节，提供针对性训练

var storage = require('../../utils/storage');
var localization = require('../../utils/localization');
var config = require('../../config');

Page({
  data: {
    adUnitId: config.bannerAdUnitId || '',
    totalPractice: 0,
    reviewCount: 0,
    hasData: false,
    positionStats: [],
    phaseStats: [],
    wrongRecords: [],
    suggestions: [],
    selectedRecord: null,
    showDetail: false,
    texts: {}
  },

  onShow: function () {
    // 每次显示页面时加载文本与数据，支持语言切换刷新
    this.loadTexts();
    this.loadData();
    // 顶部导航栏标题跟随语言切换
    wx.setNavigationBarTitle({ title: localization.getString('weakness_review') });
  },

  // 加载翻译文本
  loadTexts: function () {
    var L = localization.getString;
    this.setData({
      texts: {
        weakness_review: L('weakness_review'),
        weakness_subtitle: L('weakness_subtitle'),
        weak_positions: L('weak_positions'),
        weak_phases: L('weak_phases'),
        weak_actions: L('weak_actions'),
        wrong_records: L('wrong_records'),
        practice_again: L('practice_again'),
        no_weakness: L('no_weakness'),
        go_train: L('go_train'),
        review_count: L('review_count'),
        total_practice: L('total_practice'),
        accuracy: L('accuracy'),
        average_score: L('average_score'),
        position_stats: L('position_stats'),
        phase_stats: L('phase_stats'),
        action_stats: L('action_stats'),
        preflop: L('preflop'),
        flop: L('flop'),
        turn: L('turn'),
        river: L('river'),
        fold: L('fold'),
        call: L('call'),
        raise: L('raise'),
        bet: L('bet'),
        check: L('check'),
        all_in: L('all_in'),
        utg: L('utg'),
        mp: L('mp'),
        co: L('co'),
        btn: L('btn'),
        sb: L('sb'),
        bb: L('bb'),
        correct: L('correct'),
        incorrect: L('incorrect'),
        score: L('score'),
        hands: L('hands'),
        confirm: L('confirm'),
        cancel: L('cancel'),
        gto_recommendation: L('gto_recommendation'),
        your_play: L('your_play'),
        ev_loss: L('ev_loss'),
        your_hand: L('your_hand'),
        community_cards: L('community_cards'),
        action_line: L('action_line'),
        pot: L('pot')
      }
    });
  },

  // 加载错题与薄弱环节数据
  loadData: function () {
    var stats = storage.getStatistics();
    var history = storage.getPracticeHistory();

    var hasData = stats.totalPractice > 0;

    // 格式化位置统计（按正确率升序，最弱的在前）
    var positionStats = this.formatPositionStats(stats.byPosition);
    // 格式化阶段统计（按正确率升序）
    var phaseStats = this.formatPhaseStats(stats.byPhase);
    // 获取最近20条错误记录
    var wrongRecords = this.formatWrongRecords(history);
    // 根据薄弱环节生成训练建议
    var suggestions = this.generateSuggestions(positionStats, phaseStats);

    this.setData({
      totalPractice: stats.totalPractice,
      reviewCount: wrongRecords.length,
      hasData: hasData,
      positionStats: positionStats,
      phaseStats: phaseStats,
      wrongRecords: wrongRecords,
      suggestions: suggestions,
      showDetail: false,
      selectedRecord: null
    });
  },

  // 格式化位置统计 - 按正确率升序排列（最弱在前）
  formatPositionStats: function (byPosition) {
    var result = [];
    for (var pos in byPosition) {
      var s = byPosition[pos];
      if (s.total === 0) continue;
      var accuracy = s.accuracy;
      result.push({
        position: pos,
        positionDisplay: this.getPositionDisplay(pos),
        count: s.total,
        accuracy: accuracy,
        accuracyDisplay: Math.round(accuracy * 100) + '%',
        avgScore: s.avgScore,
        avgScoreDisplay: s.avgScore.toFixed(1),
        progressWidth: Math.round(accuracy * 100),
        level: this.getRateLevel(accuracy)
      });
    }
    // 按正确率升序排列（最弱的在前）
    result.sort(function (a, b) {
      return a.accuracy - b.accuracy;
    });
    return result;
  },

  // 格式化阶段统计 - 按正确率升序排列（最弱在前）
  formatPhaseStats: function (byPhase) {
    var L = localization.getString;
    // 按阶段顺序收集
    var phaseOrder = ['preflop', 'flop', 'turn', 'river'];
    var result = [];
    for (var i = 0; i < phaseOrder.length; i++) {
      var ph = phaseOrder[i];
      var s = byPhase[ph];
      if (!s || s.total === 0) continue;
      var accuracy = s.accuracy;
      result.push({
        phase: ph,
        phaseDisplay: L(ph),
        count: s.total,
        accuracy: accuracy,
        accuracyDisplay: Math.round(accuracy * 100) + '%',
        avgScore: s.avgScore,
        avgScoreDisplay: s.avgScore.toFixed(1),
        progressWidth: Math.round(accuracy * 100),
        level: this.getRateLevel(accuracy)
      });
    }
    // 按正确率升序排列（最弱的在前）
    result.sort(function (a, b) {
      return a.accuracy - b.accuracy;
    });
    return result;
  },

  // 格式化错误记录 - 取最近20条错误记录
  formatWrongRecords: function (history) {
    var L = localization.getString;
    var result = [];
    for (var i = 0; i < history.length && result.length < 20; i++) {
      var r = history[i];
      if (r.isCorrect) continue;
      result.push({
        id: r.id || r.timestamp || i,
        phase: r.phase,
        phaseDisplay: L(r.phase) || r.phase,
        position: r.position,
        positionDisplay: this.getPositionDisplay(r.position),
        playerAction: r.playerAction,
        playerActionDisplay: this.getActionDisplay(r.playerAction),
        gtoAction: r.gtoAction,
        gtoActionDisplay: this.getActionDisplay(r.gtoAction),
        score: r.score || 0,
        evLoss: r.evLoss || 0,
        isCorrect: false,
        // 原题还原
        handCards: this.formatCards(r.playerHand),
        boardCards: this.formatCards(r.communityCards),
        potDisplay: (r.potSize || 0) + ' ' + L('units'),
        betToCallDisplay: r.betToCall > 0 ? r.betToCall + ' ' + L('units') : '',
        // 行动线
        actionLine: this.formatActionLine(r.actionLine)
      });
    }
    return result;
  },

  // 格式化行动线为可读文本
  formatActionLine: function (line) {
    if (!line || !Array.isArray(line) || line.length === 0) return '';
    var L = localization.getString;
    var self = this;
    var parts = [];
    for (var i = 0; i < line.length; i++) {
      var step = line[i];
      var actDisplay = self.getActionDisplay(step.action);
      var text = step.pos + ' ' + actDisplay;
      if (step.amount > 0) text += ' ' + step.amount + 'BB';
      parts.push(text);
    }
    return parts.join('  →  ');
  },

  // 格式化牌面为显示结构
  formatCards: function (cards) {
    if (!cards || !Array.isArray(cards)) return [];
    var self = this;
    return cards.map(function (c) {
      var rank = c.rank || (c.rankDisplay || '');
      var suit = c.suit || (c.suitSymbol || '');
      var isRed = !!c.isRed;
      return {
        display: rank + suit,
        isRed: isRed,
        cardClass: isRed ? 'card-red' : 'card-black'
      };
    });
  },

  // 获取位置显示名（位置存储为大写，国际化key为小写）
  getPositionDisplay: function (pos) {
    var L = localization.getString;
    if (!pos) return '';
    var key = String(pos).toLowerCase();
    var display = L(key);
    return display || pos;
  },

  // 行动显示（all-in 转为 all_in 查找）
  getActionDisplay: function (rawValue) {
    var L = localization.getString;
    if (!rawValue) return '';
    var key = rawValue === 'all-in' ? 'all_in' : rawValue;
    return L(key) || rawValue;
  },

  // 根据正确率返回等级：danger(<60%) / warning(60-80%) / success(>=80%)
  getRateLevel: function (accuracy) {
    if (accuracy < 0.6) return 'danger';
    if (accuracy < 0.8) return 'warning';
    return 'success';
  },

  // 根据薄弱环节生成训练建议（基于已有国际化key组合）
  generateSuggestions: function (positionStats, phaseStats) {
    var L = localization.getString;
    var suggestions = [];

    // 找出最弱的位置（已按升序排列，第一个最弱），正确率低于80%才提示
    if (positionStats.length > 0) {
      var weakestPos = positionStats[0];
      if (weakestPos && weakestPos.accuracy < 0.8) {
        suggestions.push({
          icon: '🎯',
          label: L('weak_positions'),
          detail: weakestPos.positionDisplay + ' · ' + weakestPos.accuracyDisplay
        });
      }
    }

    // 找出最弱的阶段（已按升序排列），正确率低于80%才提示
    if (phaseStats.length > 0) {
      var weakestPhase = phaseStats[0];
      if (weakestPhase && weakestPhase.accuracy < 0.8) {
        suggestions.push({
          icon: '🔄',
          label: L('weak_phases'),
          detail: weakestPhase.phaseDisplay + ' · ' + weakestPhase.accuracyDisplay
        });
      }
    }

    // 如果没有明显弱点，给出鼓励建议
    if (suggestions.length === 0) {
      suggestions.push({
        icon: '⭐',
        label: L('accuracy'),
        detail: '≥ 80%'
      });
    }

    return suggestions;
  },

  // 点击错误记录查看详情
  onRecordTap: function (e) {
    var index = e.currentTarget.dataset.index;
    var record = this.data.wrongRecords[index];
    if (!record) return;
    this.setData({
      selectedRecord: record,
      showDetail: true
    });
  },

  // 关闭详情弹窗
  closeDetail: function () {
    this.setData({
      showDetail: false,
      selectedRecord: null
    });
  },

  // 开始针对性训练 / 重新练习（navigateTo 保留栈，可返回弱项列表，手势/返回与人机对战一致）
  // 空态行动入口：直接进快速训练，比绕回首页少两步
  onEmptyStart: function () {
    wx.navigateTo({ url: '/pages/practice/practice?mode=quick' });
  },

  startTargetedPractice: function () {
    wx.navigateTo({ url: '/pages/practice/practice?mode=quick' });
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
