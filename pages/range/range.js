// range.js
// 手牌范围表页面 - 展示各位置 GTO 开牌范围矩阵
// 纯策略教学工具

var localization = require('../../utils/localization');
var rangeChart = require('../../utils/rangeChart');
var config = require('../../config');

var Action = rangeChart.Action;
var Scenario = rangeChart.Scenario;

Page({
  data: {
    adUnitId: config.bannerAdUnitId || '',
    // 位置选项
    positions: [],
    // 场景选项
    scenarios: [],
    // 当前选择
    currentPosition: 'UTG',
    currentScenario: 'open_raise',
    // 13x13 矩阵数据
    matrix: [],
    // 范围百分比
    rangePercent: 0,
    // 图例
    legend: [],
    // 详情弹窗
    showDetail: false,
    detail: null,
    // 国际化文本
    texts: {}
  },

  onLoad: function () {
    this.loadTexts();
    this.refreshRange();
  },

  // 页面每次显示时刷新国际化文本，支持语言切换后刷新
  onShow: function () {
    this.loadTexts();
    this.refreshRange();
    // 顶部导航栏标题跟随语言切换
    wx.setNavigationBarTitle({ title: localization.getString('range_chart') });
  },

  // 加载国际化文本
  loadTexts: function () {
    var L = localization.getString;
    this.setData({
      texts: {
        title: L('range_chart'),
        subtitle: L('range_chart_subtitle'),
        select_position: L('select_position'),
        select_scenario: L('select_scenario'),
        legend: L('range_legend'),
        total_range: L('total_range'),
        hands_percent: L('hands_percent'),
        close: L('close')
      },
      positions: [
        { value: 'UTG', label: L('utg') },
        { value: 'MP', label: L('mp') },
        { value: 'CO', label: L('co') },
        { value: 'BTN', label: L('btn') },
        { value: 'SB', label: L('sb') },
        { value: 'BB', label: L('bb') }
      ],
      scenarios: [
        { value: Scenario.OPEN_RAISE, label: L('open_raise') },
        { value: Scenario.FACING_3BET, label: L('facing_3bet') },
        { value: Scenario.FACING_4BET, label: L('facing_4bet') }
      ],
      legend: [
        { action: Action.FOLD, label: L('range_action_fold') },
        { action: Action.CALL, label: L('range_action_call') },
        { action: Action.RAISE, label: L('range_action_raise') },
        { action: Action.THREE_BET, label: L('range_action_3bet') },
        { action: Action.ALL_IN, label: L('range_action_allin') }
      ]
    });
  },

  // 根据当前位置与场景刷新范围矩阵
  refreshRange: function () {
    var pos = this.data.currentPosition;
    var sce = this.data.currentScenario;
    var result = rangeChart.buildRangeMatrix(pos, sce);
    var percent = rangeChart.calcRangePercent(result.actionMap);
    this.setData({
      matrix: result.matrix,
      rangePercent: percent
    });
  },

  // 切换位置
  onPositionChange: function (e) {
    var value = e.currentTarget.dataset.value;
    if (value === this.data.currentPosition) return;
    this.setData({ currentPosition: value });
    this.refreshRange();
  },

  // 切换场景
  onScenarioChange: function (e) {
    var value = e.currentTarget.dataset.value;
    if (value === this.data.currentScenario) return;
    this.setData({ currentScenario: value });
    this.refreshRange();
  },

  // 点击单元格显示详情
  onCellTap: function (e) {
    var hand = e.currentTarget.dataset.hand;
    if (!hand) return;
    var pos = this.data.currentPosition;
    var sce = this.data.currentScenario;
    var result = rangeChart.buildRangeMatrix(pos, sce);
    var action = result.actionMap[hand] || Action.FOLD;
    var combos = rangeChart.getCombos(hand);
    var percent = rangeChart.calcRangePercent(result.actionMap);
    var actionLabel = this.actionLabel(action);
    var scenarioLabel = this.scenarioLabel(sce);

    this.setData({
      showDetail: true,
      detail: {
        hand: hand,
        action: action,
        actionLabel: actionLabel,
        combos: combos,
        rangePercent: percent,
        scenarioLabel: scenarioLabel,
        positionLabel: this.positionLabel(pos),
        description: this.buildDescription(action, sce, hand)
      }
    });
  },

  // 关闭详情弹窗
  closeDetail: function () {
    this.setData({ showDetail: false, detail: null });
  },

  // 根据动作返回对应文案
  actionLabel: function (action) {
    var L = localization.getString;
    if (action === Action.FOLD) return L('range_action_fold');
    if (action === Action.CALL) return L('range_action_call');
    if (action === Action.RAISE) return L('range_action_raise');
    if (action === Action.THREE_BET) return L('range_action_3bet');
    if (action === Action.ALL_IN) return L('range_action_allin');
    return action;
  },

  // 场景文案
  scenarioLabel: function (sce) {
    var L = localization.getString;
    if (sce === Scenario.OPEN_RAISE) return L('open_raise');
    if (sce === Scenario.FACING_3BET) return L('facing_3bet');
    if (sce === Scenario.FACING_4BET) return L('facing_4bet');
    return sce;
  },

  // 位置文案
  positionLabel: function (pos) {
    var L = localization.getString;
    var key = pos.toLowerCase();
    return L(key);
  },

  // 生成手牌的简要策略说明
  buildDescription: function (action, scenario, hand) {
    var L = localization.getString;
    if (action === Action.FOLD) {
      return L('str_marginal_early_fold');
    }
    if (scenario === Scenario.OPEN_RAISE) {
      if (action === Action.RAISE) return L('str_strong_value');
      if (action === Action.CALL) return L('str_call_control');
    }
    if (scenario === Scenario.FACING_3BET) {
      if (action === Action.ALL_IN) return L('str_3bet_value');
      if (action === Action.THREE_BET) return L('str_3bet_occasionally');
      if (action === Action.CALL) return L('str_strong_call');
    }
    if (scenario === Scenario.FACING_4BET) {
      if (action === Action.ALL_IN) return L('str_3bet_value');
      if (action === Action.CALL) return L('str_strong_call');
    }
    return '';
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
