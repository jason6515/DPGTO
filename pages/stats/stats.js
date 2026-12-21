// stats.js
// 学习统计页面 - 专业数据分析
// 含能力雷达图、趋势对比、详细指标分析

var storage = require('../../utils/storage');
var localization = require('../../utils/localization');
var config = require('../../config');
var points = require('../../utils/points');
var user = require('../../utils/user');

// 设备像素比兜底：基础库/模拟器可能返回异常值
function getPixelRatio() {
  try {
    var info = (typeof wx.getWindowInfo === 'function') ? wx.getWindowInfo() : wx.getSystemInfoSync();
    var r = Number(info && info.pixelRatio);
    return (r > 0 && r < 6) ? r : 2;
  } catch (e) {
    return 2;
  }
}

// 尺寸收敛：非法值回落，且限制在合理区间，避免小屏溢出 / 大屏空旷
function fitSize(value, min, max, fallback) {
  var n = Number(value);
  if (!isFinite(n) || n <= 0) n = fallback;
  return Math.max(min, Math.min(Math.round(n), max));
}

Page({
  data: {
    adUnitId: config.bannerAdUnitId || '',
    reportCostValue: points.CONSTANTS.REPORT_COST,
    reportCostTag: '',
    // 总览数据
    totalPractice: 0,
    correctRate: 0,
    correctRateDisplay: '0%',
    averageScore: 0,
    averageScoreDisplay: '0',
    avgEvLoss: 0,
    avgEvLossDisplay: '0',
    currentStreak: 0,
    bestStreak: 0,
    avgBalanceScore: 0,
    avgBalanceScoreDisplay: '0',

    // 趋势数据
    scoreTrend: [],
    accuracyTrend: [],
    trendDifference: 0,
    trendDirection: 'stable',
    trendDirectionDisplay: '',

    // 雷达图能力数据
    radarData: [],
    radarMaxValue: 100,

    // 图表显示尺寸（px）：由容器宽度测量后写入，供 WXML 内联 style 绑定
    // 不直接改 canvas.style —— 2d canvas 的 node 不保证存在 style 对象
    radarSize: 300,
    trendW: 300,
    trendH: 174,

    // 图表位图：canvas 只负责离屏绘制，页面展示导出后的 PNG。
    // 空串时显示等高骨架，绝不让原生 canvas 回到页面里
    radarImg: '',
    trendImg: '',

    // 分类统计
    positionStats: [],
    phaseStats: [],
    actionStats: [],

    // 最近练习
    recentRecords: [],

    // 状态
    showClearConfirm: false,
    hasData: false,
    bestPosition: '',
    worstPosition: '',
    bestPhase: '',
    worstPhase: '',

    // 分析洞察
    insights: [],

    // 国际化文本
    texts: {}
  },

  onShow: function () {
    var self = this;
    this.loadTextsIfChanged();
    // 等 setData 渲染完成（canvas 在 wx:if 里）后再量尺寸、绑定样式、绘制
    this.loadStats(function () { self.prepareChartSizes(); });
    // 顶部导航栏标题跟随语言切换
    wx.setNavigationBarTitle({ title: localization.getString('stats') });
    // 更新自定义导航栏选中态
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().sync(2);
    }
  },

  // 语言未变化时跳过 texts 重建
  loadTextsIfChanged: function () {
    var lang = localization.getCurrentLanguage();
    if (this._lang === lang && this.data.texts && this.data.texts.stats) return;
    this._lang = lang;
    // 趋势描述、雷达轴名、分析洞察都是「算好写进 data 的本地化字符串」，
    // 而 loadStats 的缓存键只有「历史条数 + 累计练习数」。语言变了数据没变，
    // 缓存照样命中，于是英文态整块统计仍是中文。这里主动让缓存失效一次。
    this._statsVer = null;
    this.loadTexts();
  },

  loadTexts: function () {
    var L = localization.getString;
    var costTag = L('report_cost_tag').replace('{0}', points.CONSTANTS.REPORT_COST);
    this.setData({
      reportCostTag: costTag,
      texts: {
        stats: L('stats'),
        stats_subtitle: L('stats_subtitle'),
        overview: L('overview'),
        total_practice: L('total_practice'),
        accuracy: L('accuracy'),
        average_score: L('average_score'),
        avg_ev_loss: L('avg_ev_loss'),
        avg_balance: L('avg_balance'),
        score_trend: L('score_trend'),
        position_stats: L('position_stats'),
        phase_stats: L('phase_stats'),
        action_stats: L('action_stats'),
        recent_practice: L('recent_practice'),
        clear_history: L('clear_history'),
        clear_confirm: L('clear_confirm'),
        confirm: L('confirm'),
        cancel: L('cancel'),
        correct: L('correct'),
        incorrect: L('incorrect'),
        score: L('score'),
        hands: L('hands'),
        hands_count: L('hands_count'),
        no_data: L('no_data'),
        best_position: L('best_position'),
        worst_position: L('worst_position'),
        best_phase: L('best_phase'),
        worst_phase: L('worst_phase'),
        improvement: L('improvement'),
        current_streak: L('current_streak'),
        best_streak: L('best_streak'),
        last_10: L('last_10'),
        last_50: L('last_50'),
        trend_up: L('trend_up'),
        trend_down: L('trend_down'),
        trend_stable: L('trend_stable'),
        fold: L('fold'),
        call: L('call'),
        raise: L('raise'),
        bet: L('bet'),
        check: L('check'),
        all_in: L('all_in'),
        ability_radar: L('ability_radar'),
        insights: L('insights'),
        preflop_ability: L('preflop_ability'),
        postflop_ability: L('postflop_ability'),
        position_awareness: L('position_awareness'),
        aggression_control: L('aggression_control'),
        patience: L('patience'),
        consistency: L('consistency'),
        // 专业报告
        report_generate: L('report_generate'),
        report_cost: L('report_cost'),
        report_title: L('report_title'),
        report_subtitle: L('report_subtitle'),
        report_need_practice: L('report_need_practice'),
        report_lock_sub: L('report_lock_sub'),
        go_train: L('go_train'),
        report_consume_ok: L('report_consume_ok'),
        report_consume_fail: L('report_consume_fail'),
        points_tip_earn: L('points_tip_earn'),
        go_points_settings: L('go_points_settings'),
        confirm: L('confirm'),
        cancel: L('cancel')
      }
    });
  },

  // ============ 生成专业分析报告 ============
  // 跳转「我的」页签到获取积分（充值暂未上线，仅提供每日签到免费获取）
  goPointsSettings: function () {
    wx.switchTab({
      url: '/pages/settings/settings',
      fail: function () {
        wx.showToast({ title: localization.getString('go_points_settings'), icon: 'none' });
      }
    });
  },

  // 空态「开始训练」：home 是 tab 页，必须 switchTab（navigateTo 会失败）
  onGoTrain: function () {
    wx.switchTab({ url: '/pages/home/home' });
  },

  onGenerateReport: function () {
    var self = this;
    var L = localization.getString;
    // 前置：必须有训练数据。
    // 扣费发生在跳转之前，若这里不拦，无数据的用户会被先扣 60 积分、
    // 进到报告页才看到「暂无训练数据，无法生成报告」—— 白白损失积分。
    if (!this.data.hasData) {
      wx.showToast({ title: L('report_need_practice'), icon: 'none', duration: 1800 });
      return;
    }
    // 前置：必须登录
    if (!user.hasLoggedIn()) {
      wx.showModal({
        title: L('report_title'),
        content: L('report_require_login'),
        confirmText: L('login_go'),
        cancelText: L('cancel'),
        success: function (res) {
          if (res.confirm) wx.navigateTo({ url: '/pages/login/login' });
        }
      });
      return;
    }
    var access = points.checkReportAccess();
    var cost = access.cost;
    if (!access.canGenerate) {
      // 积分不足：告知差额 + 获取方式
      wx.showModal({
        title: L('points_insufficient'),
        content: L('report_insufficient')
          .replace('{0}', cost)
          .replace('{1}', access.balance)
          .replace('{2}', access.shortfall)
          + '\n\n' + L('points_tip_earn'),
        confirmText: L('go_points_settings'),
        cancelText: L('cancel'),
        success: function (res) {
          if (res.confirm) {
            self.goPointsSettings();
          }
        }
      });
      return;
    }
    wx.showModal({
      title: L('report_title'),
      content: L('report_cost').replace('{0}', cost),
      confirmText: L('confirm'),
      cancelText: L('cancel'),
      success: function (res) {
        if (res.confirm) {
          // 扣费
          var r = points.consumeReport();
          if (!r.success) {
            // 积分不足（兜底）：醒目弹窗引导签到
            wx.showModal({
              title: L('points_insufficient'),
              content: L('report_insufficient')
                .replace('{0}', cost)
                .replace('{1}', points.getBalance())
                .replace('{2}', Math.max(0, cost - points.getBalance()))
                + '\n\n' + L('points_tip_earn'),
              confirmText: L('go_points_settings'),
              cancelText: L('cancel'),
              success: function (res2) {
                if (res2.confirm) {
                  self.goPointsSettings();
                }
              }
            });
            return;
          }
          wx.showToast({ title: L('report_consume_ok').replace('{0}', cost), icon: 'none' });
          // 跳转报告页
          setTimeout(function () {
            wx.navigateTo({ url: '/pages/report/report?from=stats' });
          }, 600);
        }
      }
    });
  },

  loadStats: function (done) {
    var self = this;
    var L = localization.getString;

    // 数据版本缓存：历史条数 + 累计练习数未变化时跳过全量重算（切 tab 回到统计页不再卡顿），
    // 仅重绘 canvas（尺寸可能因窗口变化而改变）。
    var history = storage.getPracticeHistory();
    var meta = storage.getMeta();
    var ver = history.length + '|' + (meta.total || 0);
    if (this._statsVer === ver && this.data.hasData !== undefined) {
      if (typeof done === 'function') done();
      return;
    }
    this._statsVer = ver;

    var stats = storage.getStatistics();
    var recent = storage.getRecentPractice(10);

    var hasData = stats.totalPractice > 0;
    var correctRateDisplay = hasData ? Math.round(stats.accuracy * 100) + '%' : '0%';
    var averageScoreDisplay = hasData ? stats.averageScore.toFixed(1) : '0';
    var avgEvLossDisplay = hasData ? stats.averageEvLoss.toFixed(2) : '0';

    // 平均平衡度：只统计「有 balanceScore 的记录」。
    // 历史遗留记录（早期版本未落库该字段）不参与计算；一条都没有时显示占位符，
    // 否则会误报 0%（看起来像「策略完全失衡」，与事实不符）。
    var balanceSum = 0;
    var balanceCount = 0;
    for (var b = 0; b < history.length; b++) {
      if (typeof history[b].balanceScore === 'number') {
        balanceSum += history[b].balanceScore;
        balanceCount++;
      }
    }
    var avgBalanceScoreDisplay = balanceCount > 0
      ? Math.round(balanceSum / balanceCount) + '%'
      : '—';

    // 连击数据：当前连胜与最高连胜来自持久化元数据（不受历史留存条数限制）
    var currentStreak = stats.currentStreak || 0;
    var bestStreak = stats.bestStreak || 0;

    // 趋势数据（最近30手）
    var scoreTrend = [];
    var accuracyTrend = [];
    var recent30 = history.slice(0, 30).reverse();
    var cumulativeCorrect = 0;
    for (var j = 0; j < recent30.length; j++) {
      var r = recent30[j];
      scoreTrend.push(r.score || 0);
      if (r.isCorrect) cumulativeCorrect++;
      accuracyTrend.push(Math.round((cumulativeCorrect / (j + 1)) * 100));
    }

    // 趋势方向分析
    var trendDirection = 'stable';
    var trendDirectionDisplay = L('trend_stable');
    var trendDifference = 0;
    if (scoreTrend.length >= 10) {
      var last10 = scoreTrend.slice(-10);
      var prev10 = scoreTrend.slice(-20, -10);
      if (prev10.length > 0) {
        var last10Avg = last10.reduce(function (a, b) { return a + b; }, 0) / last10.length;
        var prev10Avg = prev10.reduce(function (a, b) { return a + b; }, 0) / prev10.length;
        trendDifference = last10Avg - prev10Avg;
        if (trendDifference > 3) {
          trendDirection = 'up';
          trendDirectionDisplay = L('trend_up') + ' +' + trendDifference.toFixed(1);
        } else if (trendDifference < -3) {
          trendDirection = 'down';
          trendDirectionDisplay = L('trend_down') + ' ' + trendDifference.toFixed(1);
        }
      }
    }

    var positionStats = self.formatPositionStats(stats.byPosition);
    var phaseStats = self.formatPhaseStats(stats.byPhase);
    var actionStats = self.formatActionStats(stats.byAction);
    var recentRecords = self.formatRecords(recent);

    // 找出最佳和最弱位置
    var bestPosition = '';
    var worstPosition = '';
    if (positionStats.length > 0) {
      var sorted = positionStats.slice().sort(function (a, b) {
        return b.correctRate - a.correctRate;
      });
      bestPosition = sorted[0].positionDisplay;
      worstPosition = sorted[sorted.length - 1].positionDisplay;
    }

    // 最佳和最弱阶段
    var bestPhase = '';
    var worstPhase = '';
    if (phaseStats.length > 0) {
      var sortedPhases = phaseStats.slice().sort(function (a, b) {
        return b.correctRate - a.correctRate;
      });
      bestPhase = sortedPhases[0].phaseDisplay;
      worstPhase = sortedPhases[sortedPhases.length - 1].phaseDisplay;
    }

    // 计算雷达图能力数据
    var radarData = self.calculateRadarData(stats, history);

    // 生成分析洞察
    var insights = self.generateInsights(stats, positionStats, phaseStats, actionStats);

    // 每次数据重算都让在途的异步导出作废，避免清空历史后旧位图被写回
    self._chartVer = (self._chartVer || 0) + 1;

    self.setData({
      totalPractice: stats.totalPractice,
      correctRate: stats.accuracy,
      correctRateDisplay: correctRateDisplay,
      averageScore: stats.averageScore,
      averageScoreDisplay: averageScoreDisplay,
      avgEvLoss: stats.averageEvLoss,
      avgEvLossDisplay: avgEvLossDisplay,
      currentStreak: currentStreak,
      bestStreak: bestStreak,
      avgBalanceScore: balanceCount > 0 ? Math.round(balanceSum / balanceCount) : 0,
      avgBalanceScoreDisplay: avgBalanceScoreDisplay,
      scoreTrend: scoreTrend,
      accuracyTrend: accuracyTrend,
      trendDifference: trendDifference,
      trendDirection: trendDirection,
      trendDirectionDisplay: trendDirectionDisplay,
      positionStats: positionStats,
      phaseStats: phaseStats,
      actionStats: actionStats,
      recentRecords: recentRecords,
      hasData: hasData,
      bestPosition: bestPosition,
      worstPosition: worstPosition,
      bestPhase: bestPhase,
      worstPhase: worstPhase,
      radarData: radarData,
      insights: insights,
      // 清空历史后立刻丢弃旧位图，避免下一局还残留上一张图表
      radarImg: hasData ? self.data.radarImg : '',
      trendImg: hasData ? self.data.trendImg : '',
      showClearConfirm: false
    }, function () {
      if (typeof done === 'function') done();
    });
  },

  // 计算能力雷达图数据
  calculateRadarData: function (stats, history) {
    var L = localization.getString;
    var radarData = [];

    // 1. 翻牌前能力
    var preflopStats = stats.byPhase['preflop'];
    var preflopAbility = preflopStats ? Math.round(preflopStats.accuracy * 100) : 0;
    radarData.push({
      name: L('preflop_ability'),
      value: preflopAbility,
      maxValue: 100
    });

    // 2. 翻牌后能力（综合flop/turn/river）
    var postflopTotal = 0;
    var postflopCorrect = 0;
    ['flop', 'turn', 'river'].forEach(function (ph) {
      if (stats.byPhase[ph]) {
        postflopTotal += stats.byPhase[ph].total;
        postflopCorrect += stats.byPhase[ph].correct;
      }
    });
    var postflopAbility = postflopTotal > 0 ? Math.round((postflopCorrect / postflopTotal) * 100) : 0;
    radarData.push({
      name: L('postflop_ability'),
      value: postflopAbility,
      maxValue: 100
    });

    // 3. 位置感知（不同位置的正确率方差越小越好）
    var positionAccuracies = [];
    for (var pos in stats.byPosition) {
      if (stats.byPosition[pos].total >= 3) {
        positionAccuracies.push(stats.byPosition[pos].accuracy);
      }
    }
    var positionAwareness = 50;
    if (positionAccuracies.length >= 2) {
      var avgAcc = positionAccuracies.reduce(function (a, b) { return a + b; }, 0) / positionAccuracies.length;
      var variance = positionAccuracies.reduce(function (sum, acc) {
        return sum + Math.pow(acc - avgAcc, 2);
      }, 0) / positionAccuracies.length;
      var stdDev = Math.sqrt(variance);
      // 方差越小越好（一致性强）
      positionAwareness = Math.round(Math.max(0, Math.min(100, avgAcc * 100 - stdDev * 100)));
    }
    radarData.push({
      name: L('position_awareness'),
      value: positionAwareness,
      maxValue: 100
    });

    // 4. 进攻控制（加注/下注的正确率）
    var aggressionActions = ['raise', 'bet', 'all-in'];
    var aggrTotal = 0;
    var aggrCorrect = 0;
    aggressionActions.forEach(function (act) {
      if (stats.byAction[act]) {
        aggrTotal += stats.byAction[act].total;
        aggrCorrect += stats.byAction[act].correct;
      }
    });
    var aggressionControl = aggrTotal > 0 ? Math.round((aggrCorrect / aggrTotal) * 100) : 0;
    radarData.push({
      name: L('aggression_control'),
      value: aggressionControl,
      maxValue: 100
    });

    // 5. 耐心（弃牌的正确率，反映是否在该弃时弃）
    var foldStats = stats.byAction['fold'];
    var patience = foldStats && foldStats.total > 0 ? Math.round((foldStats.correct / foldStats.total) * 100) : 0;
    radarData.push({
      name: L('patience'),
      value: patience,
      maxValue: 100
    });

    // 6. 一致性（最近10手与历史平均的差异）
    var recent10 = history.slice(0, 10);
    var recent10Correct = 0;
    for (var k = 0; k < recent10.length; k++) {
      if (recent10[k].isCorrect) recent10Correct++;
    }
    var recentAcc = recent10.length > 0 ? recent10Correct / recent10.length : 0;
    var consistency = Math.round(Math.max(0, Math.min(100, 100 - Math.abs(recentAcc - stats.accuracy) * 200)));
    radarData.push({
      name: L('consistency'),
      value: consistency,
      maxValue: 100
    });

    return radarData;
  },

  // 生成分析洞察
  generateInsights: function (stats, positionStats, phaseStats, actionStats) {
    var L = localization.getString;
    var insights = [];

    // 简单的占位符格式化（{0}、{1}）
    function fmt(key, args) {
      var text = L(key);
      for (var a = 0; a < args.length; a++) {
        text = text.replace('{' + a + '}', args[a]);
      }
      return text;
    }

    if (stats.totalPractice < 10) {
      insights.push({
        type: 'info',
        text: fmt('insight_more_data', [10])
      });
      return insights;
    }

    // 准确率洞察
    if (stats.accuracy >= 0.8) {
      insights.push({
        type: 'success',
        text: fmt('insight_accuracy_excellent', [Math.round(stats.accuracy * 100)])
      });
    } else if (stats.accuracy < 0.5) {
      insights.push({
        type: 'warning',
        text: L('insight_accuracy_low')
      });
    }

    // EV偏差洞察
    if (stats.averageEvLoss > 1.0) {
      insights.push({
        type: 'danger',
        text: fmt('insight_ev_high', [stats.averageEvLoss.toFixed(2)])
      });
    } else if (stats.averageEvLoss < 0.3 && stats.totalPractice >= 20) {
      insights.push({
        type: 'success',
        text: L('insight_ev_good')
      });
    }

    // 位置弱项洞察
    if (positionStats.length > 0) {
      var sortedPos = positionStats.slice().sort(function (a, b) {
        return a.correctRate - b.correctRate;
      });
      var weakest = sortedPos[0];
      if (weakest && weakest.count >= 3 && weakest.correctRate < 0.5) {
        insights.push({
          type: 'warning',
          text: fmt('insight_weak_position', [weakest.positionDisplay, weakest.correctRateDisplay])
        });
      }
    }

    // 阶段弱项洞察
    if (phaseStats.length > 0) {
      var sortedPh = phaseStats.slice().sort(function (a, b) {
        return a.correctRate - b.correctRate;
      });
      var weakestPhase = sortedPh[0];
      if (weakestPhase && weakestPhase.count >= 3 && weakestPhase.correctRate < 0.5) {
        insights.push({
          type: 'warning',
          text: fmt('insight_weak_phase', [weakestPhase.phaseDisplay])
        });
      }
    }

    // 进攻vs防守平衡
    var aggrActions = ['raise', 'bet'];
    var defActions = ['fold', 'check', 'call'];
    var aggrTotal = 0, aggrCorrect = 0;
    var defTotal = 0, defCorrect = 0;
    aggrActions.forEach(function (a) {
      if (stats.byAction[a]) {
        aggrTotal += stats.byAction[a].total;
        aggrCorrect += stats.byAction[a].correct;
      }
    });
    defActions.forEach(function (a) {
      if (stats.byAction[a]) {
        defTotal += stats.byAction[a].total;
        defCorrect += stats.byAction[a].correct;
      }
    });

    if (aggrTotal >= 5 && defTotal >= 5) {
      var aggrRate = aggrCorrect / aggrTotal;
      var defRate = defCorrect / defTotal;
      var diff = Math.abs(aggrRate - defRate);
      if (diff > 0.2) {
        if (aggrRate > defRate) {
          insights.push({
            type: 'info',
            text: L('insight_aggression_better')
          });
        } else {
          insights.push({
            type: 'info',
            text: L('insight_defense_better')
          });
        }
      }
    }

    return insights;
  },

  formatPositionStats: function (byPosition) {
    var result = [];
    for (var pos in byPosition) {
      var s = byPosition[pos];
      result.push({
        position: pos,
        positionDisplay: pos,
        count: s.total,
        correctRate: s.accuracy,
        correctRateDisplay: Math.round(s.accuracy * 100) + '%',
        correctRatePercent: Math.round(s.accuracy * 100),
        avgScore: s.avgScore,
        avgScoreDisplay: s.avgScore.toFixed(1),
        rateClass: this.getRateClass(s.accuracy)
      });
    }
    result.sort(function (a, b) {
      return b.count - a.count;
    });
    return result;
  },

  formatPhaseStats: function (byPhase) {
    var L = localization.getString;
    var result = [];
    var phaseOrder = ['preflop', 'flop', 'turn', 'river'];
    for (var i = 0; i < phaseOrder.length; i++) {
      var ph = phaseOrder[i];
      if (byPhase[ph]) {
        var s = byPhase[ph];
        result.push({
          phase: ph,
          phaseDisplay: L(ph),
          count: s.total,
          correctRate: s.accuracy,
          correctRateDisplay: Math.round(s.accuracy * 100) + '%',
          correctRatePercent: Math.round(s.accuracy * 100),
          avgScore: s.avgScore,
          avgScoreDisplay: s.avgScore.toFixed(1),
          rateClass: this.getRateClass(s.accuracy)
        });
      }
    }
    return result;
  },

  formatActionStats: function (byAction) {
    var L = localization.getString;
    var result = [];
    for (var act in byAction) {
      var s = byAction[act];
      var key = act === 'all-in' ? 'all_in' : act;
      var rate = s.total > 0 ? s.correct / s.total : 0;
      result.push({
        action: act,
        actionDisplay: L(key) || act,
        count: s.total,
        correctRate: rate,
        correctRateDisplay: Math.round(rate * 100) + '%',
        correctRatePercent: Math.round(rate * 100),
        rateClass: this.getRateClass(rate)
      });
    }
    result.sort(function (a, b) {
      return b.count - a.count;
    });
    return result;
  },

  getRateClass: function (rate) {
    if (rate >= 0.8) return 'success';
    if (rate >= 0.6) return 'warning';
    return 'danger';
  },

  formatRecords: function (records) {
    var L = localization.getString;
    var result = [];
    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      var phaseDisplay = L(r.phase);
      var positionDisplay = r.position;
      var sceneSummary = phaseDisplay + ' • ' + positionDisplay;
      if (r.facingBet) {
        sceneSummary += ' • ' + L('call') + ' ' + r.betToCall + ' ' + L('units');
      }

      var actionKey = r.playerAction === 'all-in' ? 'all_in' : r.playerAction;
      var actionDisplay = L(actionKey) || r.playerAction;
      var gtoKey = r.gtoAction === 'all-in' ? 'all_in' : r.gtoAction;
      var gtoDisplay = L(gtoKey) || r.gtoAction;
      var scoreDisplay = r.score || 0;

      result.push({
        timestamp: r.timestamp,
        sceneSummary: sceneSummary,
        isCorrect: r.isCorrect,
        actionDisplay: actionDisplay,
        gtoDisplay: gtoDisplay,
        scoreDisplay: scoreDisplay,
        balanceScore: r.balanceScore || 0
      });
    }
    return result;
  },

  // 统一测量容器 → 写入显示尺寸 → 渲染完成后绘制。
  // 小程序 canvas 2d 的 node 不保证带 style，写 canvas.style.width 会抛
  // "Cannot set properties of undefined (setting 'width')"；显示尺寸改由 WXML 内联 style 绑定。
  prepareChartSizes: function (done) {
    var self = this;
    if (!self.data.hasData) {
      if (typeof done === 'function') done();
      return;
    }
    var query = wx.createSelectorQuery();
    query.select('.radar-container').boundingClientRect();
    query.select('.chart-container').boundingClientRect();
    query.exec(function (res) {
      var winW = 375;
      try {
        var info = (typeof wx.getWindowInfo === 'function') ? wx.getWindowInfo() : wx.getSystemInfoSync();
        winW = Number(info && info.windowWidth) || 375;
      } catch (e) { /* 取不到屏宽就用默认值兜底 */ }
      var fallback = fitSize(winW - 76, 240, 420, 300);
      var radarRect = (res && res[0]) ? res[0] : null;
      var trendRect = (res && res[1]) ? res[1] : null;
      var radarSize = fitSize(radarRect && radarRect.width, 220, 340, Math.min(fallback, 300));
      var trendW = fitSize(trendRect && trendRect.width, 240, 420, fallback);
      var trendH = Math.round(trendW * 0.58);
      self.setData({
        radarSize: radarSize,
        trendW: trendW,
        trendH: trendH
      }, function () {
        self.drawRadarChart();
        self.drawTrendChart();
        if (typeof done === 'function') done();
      });
    });
  },

  // 屏幕尺寸变化时重新自适应
  onResize: function () {
    this.prepareChartSizes();
  },

  // 绘制趋势图：显示尺寸取自 data，绝不写 canvas.style
  drawTrendChart: function () {
    if (!this.data.scoreTrend || this.data.scoreTrend.length < 2) return;

    var data = this.data.scoreTrend;
    var width = this.data.trendW || 300;
    var height = this.data.trendH || Math.round(width * 0.58);
    var query = wx.createSelectorQuery();
    query.select('#trendCanvas').node();
    query.exec(function (res) {
      // 节点未上屏 / 取不到 2d 上下文时静默跳过，不抛异常
      if (!res || !res[0] || !res[0].node) return;
      var canvas = res[0].node;
      if (typeof canvas.getContext !== 'function') return;
      var ctx = canvas.getContext('2d');
      if (!ctx) return;
      var dpr = getPixelRatio();
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var padding = 24;
      var maxVal = 100;

      ctx.clearRect(0, 0, width, height);

      // 背景渐变
      var bgGradient = ctx.createLinearGradient(0, 0, 0, height);
      bgGradient.addColorStop(0, 'rgba(217, 184, 92, 0.02)');
      bgGradient.addColorStop(1, 'rgba(217, 184, 92, 0)');
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);

      // 绘制网格线
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (var g = 0; g <= 4; g++) {
        var y = padding + (height - padding * 2) * (g / 4);
        ctx.beginPath();
        ctx.moveTo(padding, y);
        ctx.lineTo(width - padding, y);
        ctx.stroke();
      }

      // Y轴标签
      ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
      ctx.font = '9px sans-serif';
      ctx.textAlign = 'left';
      for (var gy = 0; gy <= 4; gy++) {
        var label = (100 - gy * 25).toString();
        var ly = padding + (height - padding * 2) * (gy / 4);
        ctx.fillText(label, 2, ly + 3);
      }

      if (data.length > 1) {
        // 绘制趋势线
        ctx.strokeStyle = '#d9b85c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (var i = 0; i < data.length; i++) {
          var x = padding + (width - padding * 2) * (i / (data.length - 1));
          var y = height - padding - (height - padding * 2) * (data[i] / maxVal);
          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();

        // 填充渐变
        ctx.lineTo(width - padding, height - padding);
        ctx.lineTo(padding, height - padding);
        ctx.closePath();
        var gradient = ctx.createLinearGradient(0, padding, 0, height - padding);
        gradient.addColorStop(0, 'rgba(217, 184, 92, 0.4)');
        gradient.addColorStop(1, 'rgba(217, 184, 92, 0)');
        ctx.fillStyle = gradient;
        ctx.fill();

        // 绘制数据点
        ctx.fillStyle = '#c9a45c';
        for (var d = 0; d < data.length; d++) {
          var px = padding + (width - padding * 2) * (d / (data.length - 1));
          var py = height - padding - (height - padding * 2) * (data[d] / maxVal);
          ctx.beginPath();
          ctx.arc(px, py, 3, 0, 2 * Math.PI);
          ctx.fill();

          // 高亮最新点
          if (d === data.length - 1) {
            ctx.strokeStyle = '#d97742';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(px, py, 5, 0, 2 * Math.PI);
            ctx.stroke();
          }
        }

        // 平均线
        var avg = data.reduce(function (a, b) { return a + b; }, 0) / data.length;
        var avgY = height - padding - (height - padding * 2) * (avg / maxVal);
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(padding, avgY);
        ctx.lineTo(width - padding, avgY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 绘制完成后导出位图，页面只展示 image
      this.snapshotChart(canvas, 'trendImg', width, height, dpr);
    }.bind(this));
  },

  // 绘制能力雷达图：显示尺寸取自 data，绝不写 canvas.style
  drawRadarChart: function () {
    if (!this.data.radarData || this.data.radarData.length < 3) return;

    var data = this.data.radarData;
    var width = this.data.radarSize || 300;
    var height = width;
    var query = wx.createSelectorQuery();
    query.select('#radarCanvas').node();
    query.exec(function (res) {
      if (!res || !res[0] || !res[0].node) return;
      var canvas = res[0].node;
      if (typeof canvas.getContext !== 'function') return;
      var ctx = canvas.getContext('2d');
      if (!ctx) return;
      var dpr = getPixelRatio();
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var centerX = width / 2;
      var centerY = height / 2;
      // 半径随画布缩放，四周留出标签空间
      var radius = Math.round(width * 0.35);
      var sides = data.length;
      var angleStep = (Math.PI * 2) / sides;

      ctx.clearRect(0, 0, width, height);

      // 绘制网格圆（5层）
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      for (var layer = 1; layer <= 5; layer++) {
        var r = (radius * layer) / 5;
        ctx.beginPath();
        for (var s = 0; s < sides; s++) {
          var angle = -Math.PI / 2 + s * angleStep;
          var x = centerX + r * Math.cos(angle);
          var y = centerY + r * Math.sin(angle);
          if (s === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.closePath();
        ctx.stroke();
      }

      // 绘制轴线
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      for (var a = 0; a < sides; a++) {
        var ax = -Math.PI / 2 + a * angleStep;
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX + radius * Math.cos(ax), centerY + radius * Math.sin(ax));
        ctx.stroke();
      }

      // 绘制数据多边形
      ctx.beginPath();
      for (var d = 0; d < data.length; d++) {
        var value = data[d].value;
        var dataAngle = -Math.PI / 2 + d * angleStep;
        var dataRadius = (radius * value) / 100;
        var dx = centerX + dataRadius * Math.cos(dataAngle);
        var dy = centerY + dataRadius * Math.sin(dataAngle);
        if (d === 0) {
          ctx.moveTo(dx, dy);
        } else {
          ctx.lineTo(dx, dy);
        }
      }
      ctx.closePath();

      // 填充
      var dataGradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
      dataGradient.addColorStop(0, 'rgba(217, 184, 92, 0.5)');
      dataGradient.addColorStop(1, 'rgba(201, 164, 92, 0.2)');
      ctx.fillStyle = dataGradient;
      ctx.fill();

      // 边框
      ctx.strokeStyle = '#d9b85c';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 绘制数据点
      ctx.fillStyle = '#d97742';
      for (var p = 0; p < data.length; p++) {
        var pValue = data[p].value;
        var pAngle = -Math.PI / 2 + p * angleStep;
        var pRadius = (radius * pValue) / 100;
        var px = centerX + pRadius * Math.cos(pAngle);
        var py = centerY + pRadius * Math.sin(pAngle);
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 绘制标签
      ctx.fillStyle = 'rgba(203, 213, 225, 0.9)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (var l = 0; l < data.length; l++) {
        var labelAngle = -Math.PI / 2 + l * angleStep;
        var labelRadius = radius + 18;
        var lx = centerX + labelRadius * Math.cos(labelAngle);
        var ly = centerY + labelRadius * Math.sin(labelAngle);
        ctx.fillText(data[l].name, lx, ly);

        // 显示数值
        ctx.fillStyle = '#d9b85c';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(data[l].value.toString(), lx, ly + 12);
        ctx.fillStyle = 'rgba(203, 213, 225, 0.9)';
        ctx.font = '10px sans-serif';
      }

      // 绘制完成后导出位图，页面只展示 image
      this.snapshotChart(canvas, 'radarImg', width, height, dpr);
    }.bind(this));
  },

  // 把 2d canvas 的绘制结果导出为 PNG，交给页面上的普通 image 展示。
  // 画布节点始终放在屏幕外的离屏绘图板里（见 WXML / WXSS），
  // 因此滚动到 tabBar 后面时不会再有原生层盖住导航文字。
  // 延后一帧调用是为了等绘制指令提交，否则真机上可能导出空白位图。
  snapshotChart: function (canvas, key, width, height, dpr) {
    if (!canvas || !width || !height) return;
    var self = this;
    var ratio = (dpr > 0 && dpr < 6) ? dpr : 2;
    var ver = self._chartVer || 0;
    var retried = false;
    var doExport = function () {
      if (typeof wx.canvasToTempFilePath !== 'function') return;
      // 数据已重算（例如清空历史）时不再导出，避免旧位图被写回
      if (ver !== (self._chartVer || 0)) return;
      wx.canvasToTempFilePath({
        x: 0,
        y: 0,
        width: width,
        height: height,
        destWidth: Math.round(width * ratio),
        destHeight: Math.round(height * ratio),
        fileType: 'png',
        canvas: canvas,
        success: function (res) {
          if (!res || !res.tempFilePath) return;
          // 数据已重算（例如清空历史）时丢弃这张过期位图
          if (ver !== (self._chartVer || 0)) return;
          var patch = {};
          patch[key] = res.tempFilePath;
          self.setData(patch);
        },
        fail: function () {
          // 部分机型首次导出会遇到画布尚未合成的瞬时失败，隔一帧重试一次。
          // 仍然失败就保留等高骨架（下方能力图例与得分列表仍可读），
          // 绝不把原生 canvas 放回页面，图表不会白屏、更不会穿透导航栏
          if (retried) return;
          retried = true;
          setTimeout(doExport, 120);
        }
      });
    };
    setTimeout(doExport, 32);
  },

  showClearConfirm: function () {
    this.setData({ showClearConfirm: true });
  },

  cancelClear: function () {
    this.setData({ showClearConfirm: false });
  },

  confirmClear: function () {
    var self = this;
    storage.clearHistory();
    this.setData({ showClearConfirm: false });
    this.loadStats(function () { self.prepareChartSizes(); });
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
