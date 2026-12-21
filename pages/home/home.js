// home.js
// 训练模式选择首页 - 小程序入口

var localization = require('../../utils/localization');
var storage = require('../../utils/storage');
var config = require('../../config');

Page({
  data: {
    title: '',
    subtitle: '',
    totalPractice: 0,
    accuracyDisplay: '0%',
    currentStreak: 0,
    bestStreak: 0,
    modes: [],
    achievements: [],
    hasData: false,
    texts: {},
    adUnitId: config.bannerAdUnitId || ''
  },

  onLoad: function () {
    this.loadTexts();
    this.loadOverview();
    this.loadModes();
    this.loadAchievements();
  },

  onShow: function () {
    // 每次显示页面时刷新数据（从其他页面返回时数据可能变化）
    this.loadTextsIfChanged();
    this.loadOverview();
    this.loadModesIfChanged();
    this.loadAchievements();
    // 顶部导航栏标题跟随语言切换
    wx.setNavigationBarTitle({ title: localization.getString('home_title') });
    // 更新自定义导航栏选中态
    // sync() 同时维护选中态与导航文案：切语言后即使 pageLifetimes.show
    // 没触发，切回本页时也能立刻补上正确的语言。
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().sync(0);
    }
  },

  // 语言未变化时跳过 texts 重建，避免每次切 tab 都全量 setData
  loadTextsIfChanged: function () {
    var lang = localization.getCurrentLanguage();
    if (this._lang === lang && this.data.texts && this.data.texts.home_title) return;
    this._lang = lang;
    this.loadTexts();
  },

  // 语言未变化时跳过 modes 重建（modes 里的标题/描述来自本地化文本）
  loadModesIfChanged: function () {
    var lang = localization.getCurrentLanguage();
    if (this._modesLang === lang && this.data.modes.length > 0) return;
    this._modesLang = lang;
    this.loadModes();
  },


  // 加载翻译文本
  loadTexts: function () {
    var L = localization.getString;
    this.setData({
      title: L('home_title'),
      subtitle: L('home_subtitle'),
      texts: {
        total_practice: L('total_practice'),
        accuracy: L('accuracy'),
        achievements: L('achievements'),
        current_streak: L('current_streak'),
        best_streak: L('best_streak'),
        training_modes: L('training_modes'),
        training_center: L('training_center'),
        training_center_sub: L('training_center_sub'),
        no_data_hint: L('no_data_hint'),
        continue_achievements: L('continue_achievements'),
        start_first_achievement: L('start_first_achievement'),
        app_footer: L('app_footer')
      }
    });
  },

  // 加载训练概览数据
  loadOverview: function () {
    var stats = storage.getStatistics();
    var hasData = stats.totalPractice > 0;
    var accuracyDisplay = hasData ? Math.round(stats.accuracy * 100) + '%' : '0%';

    this.setData({
      totalPractice: stats.totalPractice,
      accuracyDisplay: accuracyDisplay,
      currentStreak: stats.currentStreak || 0,
      bestStreak: stats.bestStreak || 0,
      hasData: hasData
    });
  },

  // 加载训练模式列表
  loadModes: function () {
    var L = localization.getString;
    var modes = [
      {
        key: 'mode_match_ai',
        icon: '🃏',
        title: L('mode_match_ai'),
        desc: L('mode_match_ai_desc'),
        mode: 'match',
        action: 'navigate'
      },
      {
        key: 'mode_quick_practice',
        icon: '⚡',
        title: L('mode_quick_practice'),
        desc: L('mode_quick_practice_desc'),
        mode: 'quick',
        action: 'relaunch'
      },
      {
        key: 'mode_position_training',
        icon: '🎯',
        title: L('mode_position_training'),
        desc: L('mode_position_training_desc'),
        mode: 'position',
        action: 'relaunch'
      },
      {
        key: 'mode_phase_training',
        icon: '🔄',
        title: L('mode_phase_training'),
        desc: L('mode_phase_training_desc'),
        mode: 'phase',
        action: 'relaunch'
      },
      {
        key: 'mode_scenario_training',
        icon: '🎬',
        title: L('mode_scenario_training'),
        desc: L('mode_scenario_training_desc'),
        mode: 'scenario',
        action: 'relaunch'
      },
      {
        key: 'mode_postflop_training',
        icon: '🌊',
        title: L('mode_postflop_training'),
        desc: L('mode_postflop_training_desc'),
        mode: 'postflop',
        action: 'relaunch'
      },
      {
        key: 'mode_3bet_training',
        icon: '⚔️',
        title: L('mode_3bet_training'),
        desc: L('mode_3bet_training_desc'),
        mode: '3bet',
        action: 'relaunch'
      },
      {
        key: 'mode_range_chart',
        icon: '📊',
        title: L('mode_range_chart'),
        desc: L('mode_range_chart_desc'),
        mode: 'range',
        action: 'navigate'
      },
      {
        key: 'mode_weakness_review',
        icon: '🔧',
        title: L('mode_weakness_review'),
        desc: L('mode_weakness_review_desc'),
        mode: 'weakness',
        action: 'navigate'
      }
    ];
    this.setData({ modes: modes });
  },

  // 加载成就预览
  loadAchievements: function () {
    var L = localization.getString;
    var stats = storage.getStatistics();
    var total = stats.totalPractice;
    var acc = stats.accuracy;

    var achievements = [];

    // 初次训练
    achievements.push({
      key: 'ach_first_practice',
      name: L('ach_first_practice'),
      icon: '🌱',
      unlocked: total >= 1
    });

    // 百手达成
    achievements.push({
      key: 'ach_100_hands',
      name: L('ach_100_hands'),
      icon: '💯',
      unlocked: total >= 100
    });

    // 五百手达成
    achievements.push({
      key: 'ach_500_hands',
      name: L('ach_500_hands'),
      icon: '🏆',
      unlocked: total >= 500
    });

    // 千手达成
    achievements.push({
      key: 'ach_1000_hands',
      name: L('ach_1000_hands'),
      icon: '👑',
      unlocked: total >= 1000
    });

    // 八成正确率
    achievements.push({
      key: 'ach_80_percent_accuracy',
      name: L('ach_80_percent_accuracy'),
      icon: '⭐',
      unlocked: total >= 10 && acc >= 0.8
    });

    // 九成正确率
    achievements.push({
      key: 'ach_90_percent_accuracy',
      name: L('ach_90_percent_accuracy'),
      icon: '🌟',
      unlocked: total >= 20 && acc >= 0.9
    });

    // 十连正确
    achievements.push({
      key: 'ach_streak_10',
      name: L('ach_streak_10'),
      icon: '🔥',
      unlocked: this.data.currentStreak >= 10
    });

    // 二十连正确
    achievements.push({
      key: 'ach_streak_20',
      name: L('ach_streak_20'),
      icon: '⚡',
      unlocked: this.data.currentStreak >= 20
    });

    this.setData({ achievements: achievements });
  },

  // 点击模式卡片
  onModeTap: function (e) {
    var index = e.currentTarget.dataset.index;
    var mode = this.data.modes[index];
    if (!mode) return;

    if (mode.action === 'navigate') {
      if (mode.mode === 'range') {
        wx.navigateTo({ url: '/pages/range/range' });
      } else if (mode.mode === 'weakness') {
        wx.navigateTo({ url: '/pages/weakness/weakness' });
      } else if (mode.mode === 'match') {
        wx.navigateTo({ url: '/pages/match/match' });
      }
    } else {
      // 训练模式（3-bet对抗/翻后训练/阶段专项/快速训练等）用 navigateTo 进入，
      // 保留页面栈，返回方式与人机对战一致：系统导航栏返回箭头 + 右滑手势回训练中心
      wx.navigateTo({ url: '/pages/practice/practice?mode=' + mode.mode });
    }
  },


  // 下拉刷新
  onPullDownRefresh: function () {
    this.loadOverview();
    this.loadAchievements();
    wx.stopPullDownRefresh();
  },

  // 分享给好友
  onShareAppMessage: function () {
    return {
      title: localization.getString('share_title'),
      path: '/pages/home/home'
    };
  },

  // 分享到朋友圈
  onShareTimeline: function () {
    return {
      title: localization.getString('share_title')
    };
  }
});
