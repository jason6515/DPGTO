// settings.js
// 设置页面 - 语言、练习阶段、单位深度、音效、难度等设置

var pokerModels = require('../../utils/pokerModels');
var localization = require('../../utils/localization');
var storage = require('../../utils/storage');
var user = require('../../utils/user');
var config = require('../../config');
var points = require('../../utils/points');
var rewardedAd = require('../../utils/rewardedAd');

var PracticePhaseOption = pokerModels.PracticePhaseOption;
var StackDepth = pokerModels.StackDepth;

Page({
  data: {
    userInfo: null,
    isLoggedIn: false,
    adUnitId: config.bannerAdUnitId || '',
    currentLanguage: 'zh-CN',
    practicePhase: 'mixed',
    stackDepth: '50',
    showEVDetails: true,
    showHandStrength: true,
    soundEnabled: true,
    hapticEnabled: true,
    autoNext: false,
    difficulty: 'normal',
    languageOptions: [],
    phaseOptions: [],
    depthOptions: [],
    difficultyOptions: [],
    phaseIndex: 0,
    depthIndex: 0,
    difficultyIndex: 0,
    languageIndex: 0,
    // 个人信息
    profile: {
      totalPractice: 0,
      accuracyDisplay: '0%',
      currentStreak: 0,
      rank: '',
      rankIcon: '🌱',
      levelProgress: 0,
      nextRank: ''
    },
    // 积分
    pointsBalance: 0,
    dailyClaimed: false,
    dailyBonusAmount: 0,
    // 广告积分
    adRewardPoints: 0,
    adLimit: 0,
    adLeft: 0,
    adCapReached: false,
    adRemainDesc: '',
    todayEarned: 0,
    pointsHistory: [],
    pointsHistoryOpen: false,
    pointsTexts: {},
    texts: {}
  },

  onShow: function () {
    this.loadSettings();
    this.loadTextsIfChanged();
    this.loadProfile();
    this.loadUser();
    this.loadPoints();
    this.refreshNavigation();
  },

  // 语言未变化时跳过 texts 重建
  loadTextsIfChanged: function () {
    var lang = localization.getCurrentLanguage();
    if (this._lang === lang && this.data.texts && this.data.texts.settings) return;
    this._lang = lang;
    this.loadTexts();
  },

  // ============ 积分模块 ============
  loadPoints: function () {
    var L = localization.getString;
    var history = points.getHistory().slice(0, 20); // 仅展示最近 20 条
    // 格式化时间与类型显示
    var typeMap = {
      initial: L('points_initial_gift'),
      recharge: L('points_recharge'),
      daily: L('daily_bonus'),
      ad: L('points_ad_reward'),
      consume: L('points_consume'),
      reset: L('reset_match'),
      report: L('report_generate'),
      train: L('error_train'),
      course: L('advanced_course')
    };
    // 明细里的 desc 是落库那一刻的中文快照，历史数据无法追溯翻译。
    // 英文态若照原样显示会中英混杂；typeLabel 已经是完整的本地化说明，
    // 因此英文态留空 descLabel，中文态保持原有补充说明。
    var isEn = localization.getCurrentLanguage() === 'en-US';
    var formatted = history.map(function (h) {
      var d = new Date(h.time);
      var mm = (d.getMonth() + 1).toString().padStart(2, '0');
      var dd = d.getDate().toString().padStart(2, '0');
      var hh = d.getHours().toString().padStart(2, '0');
      var mi = d.getMinutes().toString().padStart(2, '0');
      return {
        id: h.id,
        timeStr: mm + '-' + dd + ' ' + hh + ':' + mi,
        typeLabel: typeMap[h.type] || h.type,
        amount: h.amount,
        amountStr: (h.amount > 0 ? '+' : '') + h.amount,
        isIncome: h.amount > 0,
        descLabel: isEn ? '' : (h.desc || '')
      };
    });

    var dailyClaimed = points.isDailyClaimed();
    var adState = points.getAdPointsState();
    var dailyBonus = points.CONSTANTS.DAILY_LOGIN_BONUS;

    this.setData({
      pointsBalance: points.getBalance(),
      dailyClaimed: dailyClaimed,
      dailyBonusAmount: dailyBonus,
      adRewardPoints: points.CONSTANTS.AD_REWARD_POINTS,
      adLimit: adState.limit,
      adLeft: adState.left,
      adCapReached: adState.capReached,
      adRemainDesc: adState.capReached
        ? L('ad_reward_desc_full')
        : L('ad_reward_desc').replace('{left}', adState.left),
      todayEarned: (dailyClaimed ? dailyBonus : 0) + adState.earnedToday,
      pointsHistory: formatted
    });
  },

  // 展开/收起积分明细
  onTogglePointsHistory: function () {
    this.setData({ pointsHistoryOpen: !this.data.pointsHistoryOpen });
  },

  // 每日签到（+10，每日 1 次，需登录）
  onClaimDaily: function () {
    var L = localization.getString;
    if (!this.data.isLoggedIn) {
      wx.showModal({
        title: L('daily_bonus'),
        content: L('need_login_hint'),
        confirmText: L('login_go'),
        cancelText: L('cancel'),
        success: function (res) {
          if (res.confirm) wx.navigateTo({ url: '/pages/login/login' });
        }
      });
      return;
    }
    if (this.data.dailyClaimed) {
      wx.showToast({ title: L('daily_claimed'), icon: 'none' });
      return;
    }
    var res = points.claimDailyBonus();
    if (res.success) {
      wx.showToast({
        title: L('daily_claim_success').replace('{0}', res.amount),
        icon: 'none'
      });
      this.loadPoints();
    } else if (res.reason === 'already_claimed') {
      wx.showToast({ title: L('daily_claimed'), icon: 'none' });
      this.loadPoints();
    }
  },

  // 看激励视频广告得积分（+10/次，每日 2 次，上限 20）
  // 达到上限后仍允许观看（不限制观看），但不再发放积分
  onWatchAdForPoints: function () {
    var self = this;
    var L = localization.getString;
    if (!this.data.isLoggedIn) {
      wx.showModal({
        title: L('ad_reward_title'),
        content: L('need_login_hint'),
        confirmText: L('login_go'),
        cancelText: L('cancel'),
        success: function (res) {
          if (res.confirm) wx.navigateTo({ url: '/pages/login/login' });
        }
      });
      return;
    }
    if (this._adShowing) return;

    var state = points.getAdPointsState();
    if (state.capReached) {
      // 已满上限：明确告知“不再给积分”，用户仍可继续观看
      wx.showModal({
        title: L('ad_cap_confirm_title'),
        content: L('ad_cap_confirm_content'),
        confirmText: L('ad_cap_confirm_ok'),
        cancelText: L('cancel'),
        success: function (res) {
          if (res.confirm) self.playPointsAd(true);
        }
      });
      return;
    }
    this.playPointsAd(false);
  },

  // 实际拉取激励视频并结算积分
  playPointsAd: function (overCap) {
    var self = this;
    var L = localization.getString;
    if (this._adShowing) return;
    this._adShowing = true;

    rewardedAd.show(config.rewardedVideoAdUnitId).then(function (res) {
      self._adShowing = false;
      if (!res || !res.isEnded) {
        wx.showToast({ title: L('ad_reward_unfinished'), icon: 'none' });
        return;
      }
      if (overCap) {
        wx.showToast({ title: L('ad_reward_cap_toast'), icon: 'none' });
        self.loadPoints();
        return;
      }
      var r = points.rewardAdPoints();
      if (r.success) {
        wx.showToast({
          title: L('ad_reward_success').replace('{0}', r.amount),
          icon: 'none'
        });
      } else if (r.reason === 'cap_reached') {
        wx.showToast({ title: L('ad_reward_cap_toast'), icon: 'none' });
      } else if (r.reason === 'need_login') {
        wx.showToast({ title: L('need_login_hint'), icon: 'none' });
      }
      self.loadPoints();
    }).catch(function (err) {
      self._adShowing = false;
      if (err && err.errMsg === 'ad_busy') return;
      wx.showToast({ title: L('ad_load_fail'), icon: 'none' });
    });
  },

  // 加载登录状态
  loadUser: function () {
    var self = this;
    var info = user.getUser();
    this.setData({
      userInfo: info,
      isLoggedIn: !!info
    });
    // 校验本地头像文件是否仍可访问（临时路径/被清理时会失效）
    if (info && info.avatarUrl) {
      user.resolveAvatar(info.avatarUrl, function (usable) {
        if (usable !== info.avatarUrl) {
          self.setData({ 'userInfo.avatarUrl': usable });
        }
      });
    }
  },

  // 点击登录卡片：未登录跳转登录页，已登录跳转资料编辑页
  onLoginTap: function () {
    var url = this.data.isLoggedIn ? '/pages/login/login?edit=1' : '/pages/login/login';
    wx.navigateTo({ url: url });
  },

  // 退出登录
  onLogout: function () {
    var self = this;
    wx.showModal({
      title: this.data.texts.login_out,
      content: this.data.texts.login_out_confirm,
      confirmColor: '#ef4444',
      success: function (res) {
        if (res.confirm) {
          user.clearUser();
          self.loadUser();
          self.loadPoints(); // 退出后积分显示清零
          wx.showToast({
            title: self.data.texts.login_out,
            icon: 'none'
          });
        }
      }
    });
  },

  // 加载个人信息
  loadProfile: function () {
    var L = localization.getString;
    var stats = storage.getStatistics();
    var total = stats.totalPractice;
    var accuracyDisplay = total > 0 ? Math.round(stats.accuracy * 100) + '%' : '0%';

    // 当前连胜与最高连胜来自持久化元数据（不受历史留存条数限制）
    var streak = stats.currentStreak || 0;
    var bestStreak = stats.bestStreak || 0;

    // 学习等级
    var rank = 'rank_novice';
    var nextRank = '';
    var thresholds = [
      { min: 500, key: 'rank_legend' },
      { min: 300, key: 'rank_master' },
      { min: 100, key: 'rank_advanced' },
      { min: 50, key: 'rank_skilled' },
      { min: 10, key: 'rank_learner' },
      { min: 0, key: 'rank_novice' }
    ];
    for (var r = 0; r < thresholds.length; r++) {
      if (total >= thresholds[r].min) {
        rank = thresholds[r].key;
        break;
      }
    }
    // 下一等级进度
    // thresholds 按 min 从高到低排列；total 命中的第一个即为「当前等级」，
    // 其上一档（p-1）才是「下一等级」。
    // 旧实现从末尾（min=0）往上扫，第一轮就必然命中 progress=100 并 break，
    // 导致 nextRank 永远为空、进度条整块被 wx:if 隐藏。
    var progress = 0;
    for (var p = 0; p < thresholds.length; p++) {
      if (total >= thresholds[p].min) {
        if (p > 0) {
          var curMin = thresholds[p].min;          // 当前档门槛
          var nextMin = thresholds[p - 1].min;     // 下一档门槛
          nextRank = L(thresholds[p - 1].key);
          var span = nextMin - curMin;
          progress = span > 0
            ? Math.max(0, Math.min(99, Math.round(((total - curMin) / span) * 100)))
            : 99;
        } else {
          // 已是最高等级
          progress = 100;
          nextRank = '';
        }
        break;
      }
    }

    var rankIcons = {
      rank_novice: '🌱',
      rank_learner: '📘',
      rank_skilled: '⚡',
      rank_advanced: '🎯',
      rank_master: '🏆',
      rank_legend: '👑'
    };

    this.setData({
      profile: {
        totalPractice: total,
        accuracyDisplay: accuracyDisplay,
        currentStreak: streak,
        bestStreak: bestStreak,
        rank: L(rank),
        rankIcon: rankIcons[rank] || '🌱',
        levelProgress: progress,
        nextRank: nextRank
      }
    });
  },

  loadSettings: function () {
    var settings = storage.getSettings();
    var currentLang = localization.getCurrentLanguage();
    var phaseIndex = 0;
    for (var i = 0; i < PracticePhaseOption.allCases.length; i++) {
      if (PracticePhaseOption.allCases[i].rawValue === settings.practicePhase) phaseIndex = i;
    }
    var depthIndex = 0;
    for (var j = 0; j < StackDepth.allCases.length; j++) {
      if (StackDepth.allCases[j].rawValue === settings.stackDepth) depthIndex = j;
    }
    var difficultyIndex = 0;
    var difficultyValues = ['easy', 'normal', 'hard', 'expert'];
    for (var k = 0; k < difficultyValues.length; k++) {
      if (difficultyValues[k] === settings.difficulty) difficultyIndex = k;
    }
    var languageIndex = currentLang === 'en-US' ? 1 : 0;
    this.setData({
      currentLanguage: currentLang,
      practicePhase: settings.practicePhase || 'mixed',
      stackDepth: settings.stackDepth || '100',
      showEVDetails: settings.showEV !== false,
      showHandStrength: settings.showHandStrength !== false,
      soundEnabled: settings.soundEnabled !== false,
      hapticEnabled: settings.hapticEnabled !== false,
      autoNext: settings.autoNext === true,
      difficulty: settings.difficulty || 'normal',
      phaseIndex: phaseIndex,
      depthIndex: depthIndex,
      difficultyIndex: difficultyIndex,
      languageIndex: languageIndex
    });
  },

  loadTexts: function () {
    var self = this;
    var L = localization.getString;
    this.setData({
      texts: {
        profile: L('profile'),
        profile_subtitle: L('profile_subtitle'),
        total_practice: L('total_practice'),
        accuracy: L('accuracy'),
        current_streak: L('current_streak'),
        best_streak: L('best_streak'),
        level_progress: L('level_progress'),
        next_level: L('next_level'),
        rank_current: L('rank_current'),
        training_settings: L('training_settings'),
        display_settings: L('display_settings'),
        general: L('general'),
        data_management: L('data_management'),
        view_stats: L('view_stats'),
        clear_history: L('clear_history'),
        language: L('language'),
        practice_phase: L('practice_phase'),
        stack_depth: L('stack_depth'),
        show_ev_details: L('show_ev_details'),
        show_hand_strength: L('show_hand_strength'),
        sound: L('sound'),
        sound_enabled: L('sound_enabled'),
        haptic: L('haptic'),
        haptic_enabled: L('haptic_enabled'),
        auto_next: L('auto_next'),
        auto_next_desc: L('auto_next_desc'),
        difficulty: L('difficulty'),
        reset_to_defaults: L('reset_to_defaults'),
        about: L('about'),
        app_title: L('app_title'),
        app_description: L('app_description'),
        version: L('version'),
        legal_notice: L('legal_notice'),
        legal_disclaimer: L('legal_disclaimer'),
        legal_gambling_warning: L('legal_gambling_warning'),
        legal_risk: L('legal_risk'),
        legal_virtual: L('legal_virtual'),
        share_app: L('share_app'),
        login_go: L('login_go'),
        login_guest: L('login_guest'),
        login_guest_hint: L('login_guest_hint'),
        login_welcome: L('login_welcome'),
        login_out: L('login_out'),
        login_out_confirm: L('login_out_confirm'),
        my_center: L('my_center'),
        // 积分
        points: L('points'),
        points_balance: L('points_balance'),
        points_center: L('points_center'),
        today_earned: L('today_earned'),
        points_history: L('points_history'),
        points_insufficient: L('points_insufficient'),
        points_initial_gift: L('points_initial_gift'),
        points_earned: L('points_earned'),
        points_spent: L('points_spent'),
        daily_bonus: L('daily_bonus'),
        daily_bonus_desc: L('daily_bonus_desc'),
        points_login_to_earn: L('points_login_to_earn'),
        daily_claimed: L('daily_claimed'),
        daily_claim: L('daily_claim'),
        ad_reward_title: L('ad_reward_title'),
        ad_reward_cap_title: L('ad_reward_cap_title'),
        ad_reward_cap_desc: L('ad_reward_cap_desc'),
        ad_no_points: L('ad_no_points'),
        report_generate: L('report_generate'),
        error_train: L('error_train'),
        advanced_course: L('advanced_course'),
        reset_match: L('reset_match')
      },
      languageOptions: [
        { value: 'zh-CN', display: L('chinese') },
        { value: 'en-US', display: L('english') }
      ],
      phaseOptions: self.buildPhaseOptions(),
      depthOptions: self.buildDepthOptions(),
      difficultyOptions: [
        { value: 'easy', display: L('difficulty_easy') },
        { value: 'normal', display: L('difficulty_normal') },
        { value: 'hard', display: L('difficulty_hard') },
        { value: 'expert', display: L('difficulty_expert') }
      ]
    });
  },

  buildPhaseOptions: function () {
    var L = localization.getString;
    var options = [];
    for (var i = 0; i < PracticePhaseOption.allCases.length; i++) {
      var opt = PracticePhaseOption.allCases[i];
      options.push({ value: opt.rawValue, display: L(opt.rawValue) });
    }
    return options;
  },

  buildDepthOptions: function () {
    var L = localization.getString;
    var options = [];
    for (var i = 0; i < StackDepth.allCases.length; i++) {
      var dep = StackDepth.allCases[i];
      options.push({ value: dep.rawValue, display: dep.unitCount + ' ' + L('units') });
    }
    return options;
  },

  onLanguagePicker: function (e) {
    var index = Number(e.detail.value);
    var option = this.data.languageOptions[index];
    // 快速连点 / 下标越界时 options 可能还没下发，直接取 .value 会抛错
    if (!option) return;
    var value = option.value;
    // 选中当前语言时不要白跑一遍文案与积分重建
    if (value === localization.getCurrentLanguage()) return;
    localization.setLanguage(value);
    storage.saveSettings({ language: value });
    // 同步守卫用的语言标记：否则下次 onShow 会误判「语言没变」，
    // 或反过来把刚刷新好的文案再全量重建一次。
    this._lang = value;
    this.setData({ currentLanguage: value, languageIndex: index });
    this.loadTexts();
    this.loadProfile();
    // 积分明细的 typeLabel / descLabel 也是本地化派生数据，
    // 切换当下就要刷新，否则不离开设置页展开明细会看到上一种语言。
    this.loadPoints();
    this.refreshNavigation();
  },

  // 顶部标题 + 底部导航统一刷新。settings.json 里写的是静态中文「我的」，
  // 之前全项目只有这一页没调 setNavigationBarTitle，英文态会一直是「我的」；
  // 而切换语言只刷页面内容、不刷标题，切完抬头看仍是旧语言。
  // 底部导航：setLanguage 的广播已刷新所有 tabBar 实例，这里用带守卫的
  // sync 兜底，语言没变就不会重复 setData。
  refreshNavigation: function () {
    wx.setNavigationBarTitle({ title: localization.getString('my_center') });
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().sync(4);
    }
  },

  onPhasePicker: function (e) {
    var index = Number(e.detail.value);
    var value = this.data.phaseOptions[index].value;
    storage.saveSettings({ practicePhase: value });
    this.setData({ practicePhase: value, phaseIndex: index });
  },

  onDepthPicker: function (e) {
    var index = Number(e.detail.value);
    var value = this.data.depthOptions[index].value;
    storage.saveSettings({ stackDepth: value });
    this.setData({ stackDepth: value, depthIndex: index });
  },

  onDifficultyPicker: function (e) {
    var index = Number(e.detail.value);
    var value = this.data.difficultyOptions[index].value;
    storage.saveSettings({ difficulty: value });
    this.setData({ difficulty: value, difficultyIndex: index });
  },

  onEVToggle: function (e) {
    var value = e.detail.value;
    storage.saveSettings({ showEV: value });
    this.setData({ showEVDetails: value });
  },

  onHandStrengthToggle: function (e) {
    var value = e.detail.value;
    storage.saveSettings({ showHandStrength: value });
    this.setData({ showHandStrength: value });
  },

  onSoundToggle: function (e) {
    var value = e.detail.value;
    storage.saveSettings({ soundEnabled: value });
    this.setData({ soundEnabled: value });
  },

  onHapticToggle: function (e) {
    var value = e.detail.value;
    storage.saveSettings({ hapticEnabled: value });
    this.setData({ hapticEnabled: value });
  },

  onAutoNextToggle: function (e) {
    var value = e.detail.value;
    storage.saveSettings({ autoNext: value });
    this.setData({ autoNext: value });
  },

  onReset: function () {
    storage.resetSettings();
    localization.setLanguage('zh-CN');
    this._lang = 'zh-CN';
    this.loadSettings();
    this.loadTexts();
    this.loadProfile();
    this.loadPoints();
    this.refreshNavigation();
  },

  // 查看详细统计
  onViewStats: function () {
    wx.switchTab({ url: '/pages/stats/stats' });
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
