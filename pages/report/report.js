// pages/report/report.js
// 专业分析报告 - Canvas 长图绘制与导出
// 进入页面自动读取 storage 数据并绘制；底部按钮导出到相册

var storage = require('../../utils/storage');
var localization = require('../../utils/localization');
var points = require('../../utils/points');

// 设计尺寸（rpx 基准，750rpx = 屏幕宽度）
var DESIGN_WIDTH = 750;

// 9 个固定位置（按 UTG→BB 顺序）
var POSITIONS = ['UTG', 'UTG1', 'MP', 'MP1', 'HJ', 'CO', 'BTN', 'SB', 'BB'];

// 行动类型与配色
var ACTION_KEYS = ['fold', 'check', 'call', 'bet', 'raise', 'all-in'];
var ACTION_COLORS = ['#6b7280', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

Page({
  data: {
    hasData: false,
    balance: 0,
    texts: {},
    canvasWidth: 0,
    canvasHeight: 0,
    exporting: false
  },

  onLoad: function (options) {
    this.fromStats = options && options.from === 'stats';
    this._lang = localization.getCurrentLanguage();
    this.loadTexts();
    this.buildReportView();
  },

  // 报告画布上的文字都是 computeReport / drawReport 按当前语言直接画进位图的，
  // 不是 WXML 绑定的 texts。语言变化时必须整张重算重绘，只换 texts 无效。
  buildReportView: function () {
    var stats = storage.getStatistics();
    var history = storage.getPracticeHistory();
    var hasData = stats.totalPractice > 0;

    var sysInfo = wx.getSystemInfoSync();
    var windowWidth = sysInfo.windowWidth;

    // 预计算报告数据用于确定 canvas 高度
    var report = hasData ? this.computeReport(stats, history) : null;
    this.report = report;

    // 报告为超长图，清晰度受 canvas 位图高度 4096px 硬限制约束（超限底部不渲染）。
    // 因此固定绘制宽度 500px（与屏幕宽度解耦），位图密度从「屏宽375×dpr1」提升到
    // 「500×~4047」，导出更清晰且不受设备像素比(dpr)影响；页面显示时 CSS 等比缩放到屏宽。
    var totalRpx = hasData ? report.totalHeight : 800;
    var widthPx = 500;
    while (widthPx > 320 && Math.round(totalRpx * (widthPx / DESIGN_WIDTH)) > 4000) {
      widthPx -= 40; // 极端超长报告自动收窄宽度，保证位图高度 ≤ 4000（留安全余量）
    }
    this.scale = widthPx / DESIGN_WIDTH; // rpx -> px（绘制坐标系随宽度联动）
    this.dpr = 1; // 位图尺寸 = widthPx × totalH，直接以像素密度输出，无需再乘 dpr
    var totalH = Math.round(totalRpx * this.scale);
    var displayHeight = Math.round(totalH * windowWidth / widthPx); // CSS 等比缩放到屏宽后的显示高度
    var canvasWidth = widthPx;
    var canvasHeight = totalH;

    var balance = 0;
    try { balance = points.getBalance ? points.getBalance() : 0; } catch (e) { balance = 0; }

    this.setData({
      hasData: hasData,
      balance: balance,
      canvasWidth: canvasWidth,
      canvasHeight: canvasHeight,
      displayHeight: displayHeight
    });

    if (hasData) {
      // 等 wxml 渲染完成后再绘制 Canvas
      var self = this;
      setTimeout(function () { self.drawReport(); }, 100);
    }
  },

  onShow: function () {
    var lang = localization.getCurrentLanguage();
    if (this._lang !== lang) {
      this._lang = lang;
      this.loadTexts();
      this.buildReportView();
    }
    wx.setNavigationBarTitle({ title: localization.getString('report_title') });
  },

  loadTexts: function () {
    var L = localization.getString;
    this.setData({
      texts: {
        report_title: L('report_title'),
        report_subtitle: L('report_subtitle'),
        report_scan_qr: L('report_scan_qr'),
        report_no_data: L('report_no_data'),
        report_save_tip: L('report_save_tip'),
        go_train: L('go_train'),
        report_export: L('report_export'),
        report_exporting: L('report_exporting'),
        report_export_success: L('report_export_success'),
        report_export_fail: L('report_export_fail'),
        report_open_app: L('report_open_app'),
        report_generated_at: L('report_generated_at'),
        report_level: L('report_level'),
        report_handed_count: L('report_handed_count'),
        report_overall_score: L('report_overall_score'),
        report_radar: L('report_radar'),
        report_trend_analysis: L('report_trend_analysis'),
        report_position_heatmap: L('report_position_heatmap'),
        report_action_distribution: L('report_action_distribution'),
        report_strengths: L('report_strengths'),
        report_weaknesses: L('report_weaknesses'),
        report_focus: L('report_focus'),
        report_attention: L('report_attention'),
        report_summary: L('report_summary'),
        report_recomend: L('report_recomend'),
        report_consistency: L('report_consistency'),
        report_consistency_overall: L('report_consistency_overall'),
        report_consistency_recent: L('report_consistency_recent'),
        report_trend_up: L('report_trend_up'),
        report_trend_down: L('report_trend_down'),
        report_trend_stable: L('report_trend_stable'),
        report_stability_score: L('report_stability_score'),
        report_position_group: L('report_position_group'),
        report_position_group_tip: L('report_position_group_tip'),
        pos_group_early: L('pos_group_early'),
        pos_group_mid: L('pos_group_mid'),
        pos_group_late: L('pos_group_late'),
        report_cumulative_ev: L('report_cumulative_ev'),
        report_street_action: L('report_street_action'),
        report_action_fold: L('report_action_fold'),
        report_action_passive: L('report_action_passive'),
        report_action_aggressive: L('report_action_aggressive'),
        fold: L('fold'),
        check: L('check'),
        call: L('call'),
        bet: L('bet'),
        raise: L('raise'),
        all_in: L('all_in'),
        // 复用现有 key
        accuracy: L('accuracy'),
        avg_ev_loss: L('avg_ev_loss'),
        current_streak: L('current_streak'),
        preflop_ability: L('preflop_ability'),
        postflop_ability: L('postflop_ability'),
        position_awareness: L('position_awareness'),
        aggression_control: L('aggression_control'),
        patience: L('patience'),
        consistency: L('consistency'),
        mode_phase_training_desc: L('mode_phase_training_desc'),
        mode_postflop_training_desc: L('mode_postflop_training_desc'),
        mode_position_training_desc: L('mode_position_training_desc'),
        mode_3bet_training_desc: L('mode_3bet_training_desc'),
        mode_weakness_review_desc: L('mode_weakness_review_desc'),
        mode_quick_practice_desc: L('mode_quick_practice_desc'),
        // 新增图解模块文案
        report_stage_compare: L('report_stage_compare'),
        report_ev_loss_dist: L('report_ev_loss_dist'),
        report_gto_deviation: L('report_gto_deviation'),
        report_gto_deviation_label: L('report_gto_deviation_label'),
        report_gto_match: L('report_gto_match'),
        report_pro_metrics: L('report_pro_metrics'),
        report_error_dist: L('report_error_dist'),
        report_error_total: L('report_error_total'),
        report_no_error: L('report_no_error'),
        report_correct_count: L('report_correct_count'),
        report_hands_suffix: L('report_hands_suffix'),
        report_phase_preflop: L('report_phase_preflop'),
        report_phase_postflop: L('report_phase_postflop'),
        report_phase_flop: L('report_phase_flop'),
        report_phase_turn: L('report_phase_turn'),
        report_phase_river: L('report_phase_river'),
        report_error_suffix: L('report_error_suffix'),
        report_vpip: L('report_vpip'),
        report_pfr: L('report_pfr'),
        report_3bet: L('report_3bet'),
        report_f3b: L('report_f3b'),
        report_wtsd: L('report_wtsd')
      }
    });
  },

  // ============ 报告数据计算 ============
  computeReport: function (stats, history) {
    var L = localization.getString;

    var radar = this.calculateRadar(stats, history);
    var overallScore = this.calculateOverallScore(stats, radar);
    var level = this.getLevel(overallScore);

    // 趋势：最近 30 手（按时间从旧到新）
    var recent30 = history.slice(0, 30).reverse();
    var trendScores = recent30.map(function (r) { return r.score || 0; });

    // 位置热力图
    var positionHeat = POSITIONS.map(function (p) {
      var s = stats.byPosition[p];
      return {
        name: p,
        accuracy: s && s.total > 0 ? s.correct / s.total : 0,
        count: s ? s.total : 0
      };
    });

    // 行动分布
    var actionLabels = [L('fold'), L('check'), L('call'), L('bet'), L('raise'), L('all_in')];
    var totalActions = 0;
    var actionData = ACTION_KEYS.map(function (k, i) {
      var s = stats.byAction[k];
      var c = s ? s.total : 0;
      totalActions += c;
      return { key: k, label: actionLabels[i], count: c, color: ACTION_COLORS[i] };
    });
    if (totalActions === 0) totalActions = 1;
    actionData.forEach(function (a) { a.percent = a.count / totalActions; });

    // 优势 / 弱项
    var sortedRadar = radar.slice().sort(function (a, b) { return b.value - a.value; });
    var strengths = sortedRadar.slice(0, 3).filter(function (r) { return r.value > 0; });
    var weaknesses = sortedRadar.slice(-3).reverse().filter(function (r) { return r.value < 80; });

    // 新增图解数据
    var stageCompare = this.calculateStageCompare(stats);
    var evLossByPhase = this.calculateEvLossByPhase(history);
    var proMetrics = this.calculateProMetrics(history);
    var gtoDeviation = this.calculateGtoDeviation(stats, history);
    var errorDist = this.calculateErrorDist(history);
    var consistency = this.calculateConsistency(stats, history);
    var positionGroup = this.calculatePositionGroup(stats);
    var cumulativeEv = this.calculateCumulativeEv(history);
    var streetAction = this.calculateStreetAction(history);

    // 训练建议
    var recommendations = this.generateRecommendations(weaknesses, stats, proMetrics, gtoDeviation);
    // 注意事项
    var attentions = this.generateAttentions(stats, history, proMetrics, gtoDeviation);
    // 总结
    var summary = this.generateSummary(overallScore, stats, radar, proMetrics, gtoDeviation);

    // 各区块高度（rpx）—— 与各 drawXxxSection 实际 return 值精确一致（title 占 8+50=58），杜绝卡片错位
    var nStr = Math.max(2, strengths.length);
    var nWeak = Math.max(2, weaknesses.length);
    var nRec = Math.max(2, recommendations.length);
    var nAtt = Math.max(2, attentions.length);
    var H = {
      top: 170,                 // drawTopHeader return y0+170
      overall: 216,             // 58 + 158（段位在圆环下方，宽松留白）
      radar: 332,               // 58 + 240 + 34（雷达标签避让标题）
      stageCompare: 258,        // 58 + 170 + 30
      evLoss: 258,              // 58 + 170 + 30
      trend: 262,               // 58 + 170 + 34
      consistency: 248,         // 58 + 160 + 30
      heatmap: 58 + POSITIONS.length * 32 + 14,
      action: 312,              // 58 + 220 + 34
      errorDist: 298,           // 58 + 180 + 60（错题总数移至饼图下方）
      gtoDeviation: 288,        // 58 + 170 + 60
      proMetrics: 272,          // 58 + 180 + 34
      positionGroup: 286,       // 58 + 170 + 58（说明文字移图表下方）
      cumulativeEv: 278,        // 58 + 160 + 60（BB 标注移图表下方，含底部安全边距）
      streetAction: 298,        // 58 + 160 + 80
      strengths: 68 + nStr * 36,
      weaknesses: 68 + nWeak * 36,
      focus: 68 + nRec * 44,
      attention: 68 + nAtt * 40,
      summary: 348,             // 58 + 280 + 10（超大文本框，8 行容量，保证总结完整不截断）
      bottom: 130               // 底部独立水印区（含分隔线与充足留白，完整露出）
    };
    var totalHeight = 0;
    Object.keys(H).forEach(function (k) { totalHeight += H[k]; });
    // 每个区块在绘制时前后各消耗 1 次 CARD_GAP（共 2 次），
    // 所以总高度按 nCards × 36（18×2）补齐，否则总结卡片与底部水印会被 canvas 边缘裁掉
    var nCards = Object.keys(H).length - 2;
    totalHeight += nCards * 36 + 20;

    return {
      stats: stats,
      radar: radar,
      overallScore: overallScore,
      level: level,
      trendScores: trendScores,
      positionHeat: positionHeat,
      actionData: actionData,
      totalActions: totalActions,
      strengths: strengths,
      weaknesses: weaknesses,
      recommendations: recommendations,
      attentions: attentions,
      summary: summary,
      stageCompare: stageCompare,
      evLossByPhase: evLossByPhase,
      proMetrics: proMetrics,
      gtoDeviation: gtoDeviation,
      errorDist: errorDist,
      consistency: consistency,
      positionGroup: positionGroup,
      cumulativeEv: cumulativeEv,
      streetAction: streetAction,
      generatedAt: this.formatDate(new Date()),
      totalPractice: stats.totalPractice,
      accuracy: stats.accuracy,
      heights: H,
      totalHeight: totalHeight
    };
  },

  // 翻前/翻后能力对比
  calculateStageCompare: function (stats) {
    var L = localization.getString;
    var pre = stats.byPhase['preflop'];
    var pfTot = 0, pfCor = 0;
    ['flop', 'turn', 'river'].forEach(function (ph) {
      if (stats.byPhase[ph]) { pfTot += stats.byPhase[ph].total; pfCor += stats.byPhase[ph].correct; }
    });
    return [
      { name: L('report_phase_preflop'), accuracy: pre && pre.total > 0 ? pre.accuracy : 0, count: pre ? pre.total : 0, color: '#3b82f6' },
      { name: L('report_phase_postflop'), accuracy: pfTot > 0 ? pfCor / pfTot : 0, count: pfTot, color: '#d9b85c' }
    ];
  },

  // EV 损失按阶段分布
  calculateEvLossByPhase: function (history) {
    var L = localization.getString;
    var phases = [
      { key: 'preflop', name: L('report_phase_preflop'), color: '#3b82f6' },
      { key: 'flop', name: L('report_phase_flop'), color: '#10b981' },
      { key: 'turn', name: L('report_phase_turn'), color: '#f59e0b' },
      { key: 'river', name: L('report_phase_river'), color: '#ef4444' }
    ];
    var sums = { preflop: 0, flop: 0, turn: 0, river: 0 };
    var cnts = { preflop: 0, flop: 0, turn: 0, river: 0 };
    history.forEach(function (r) {
      var ph = r.phase || 'preflop';
      if (sums[ph] !== undefined) {
        sums[ph] += Math.abs(r.evLoss || 0);
        cnts[ph]++;
      }
    });
    var out = phases.map(function (p) {
      return {
        name: p.name,
        color: p.color,
        avgEvLoss: cnts[p.key] > 0 ? sums[p.key] / cnts[p.key] : 0,
        totalEvLoss: sums[p.key],
        count: cnts[p.key]
      };
    });
    return out;
  },

  // 专业扑克指标（VPIP / PFR / 3-Bet / WTSD）
  calculateProMetrics: function (history) {
    var L = localization.getString;
    var preflopRecords = history.filter(function (r) { return r.phase === 'preflop'; });
    var preflopTotal = preflopRecords.length || 1;
    // VPIP: 翻前 call/bet/raise/all-in（自愿投入底池）
    var vpipCount = preflopRecords.filter(function (r) {
      return ['call', 'bet', 'raise', 'all-in'].indexOf(r.playerAction) > -1;
    }).length;
    // PFR: 翻前 raise/all-in
    var pfrCount = preflopRecords.filter(function (r) {
      return ['raise', 'all-in'].indexOf(r.playerAction) > -1;
    }).length;
    // 面对加注的机会（facingBet=true）
    var facingBetRecords = preflopRecords.filter(function (r) { return r.facingBet === true; });
    var facingBetTotal = facingBetRecords.length || 1;
    // 3-Bet: 面对加注时再次加注
    var threeBetCount = facingBetRecords.filter(function (r) {
      return ['raise', 'all-in'].indexOf(r.playerAction) > -1;
    }).length;
    // Fold to 3-Bet（简化：面对加注时弃牌率）
    var foldToBetCount = facingBetRecords.filter(function (r) { return r.playerAction === 'fold'; }).length;

    // WTSD 简化：河牌阶段未弃牌比例
    var riverRecords = history.filter(function (r) { return r.phase === 'river'; });
    var riverTotal = riverRecords.length || 1;
    var wtsdCount = riverRecords.filter(function (r) { return r.playerAction !== 'fold'; }).length;

    function clamp(v) { return Math.max(0, Math.min(100, Math.round(v))); }
    return [
      { name: 'VPIP', label: L('report_vpip'), value: clamp(vpipCount / preflopTotal * 100), count: vpipCount, total: preflopTotal, ideal: '20-28', color: '#3b82f6' },
      { name: 'PFR', label: L('report_pfr'), value: clamp(pfrCount / preflopTotal * 100), count: pfrCount, total: preflopTotal, ideal: '15-22', color: '#10b981' },
      { name: '3-Bet', label: L('report_3bet'), value: clamp(threeBetCount / facingBetTotal * 100), count: threeBetCount, total: facingBetTotal, ideal: '6-12', color: '#f59e0b' },
      { name: 'F3B', label: L('report_f3b'), value: clamp(foldToBetCount / facingBetTotal * 100), count: foldToBetCount, total: facingBetTotal, ideal: '50-60', color: '#a855f7' },
      { name: 'WTSD', label: L('report_wtsd'), value: clamp(wtsdCount / riverTotal * 100), count: wtsdCount, total: riverTotal, ideal: '25-35', color: '#ef4444' }
    ];
  },

  // GTO 偏离度（0-100，越低越好；这里换算成"匹配度"100-偏离度）
  calculateGtoDeviation: function (stats, history) {
    var correct = history.filter(function (r) { return r.isCorrect; }).length;
    var total = history.length || 1;
    var matchRate = correct / total; // GTO 匹配率
    var evLossAvg = stats.averageEvLoss || 0;
    // 偏离度 = (1 - 匹配率) * 0.7 + evLoss * 0.3 (限制在 0-100)
    var dev = (1 - matchRate) * 70 + Math.min(30, evLossAvg * 30);
    dev = Math.max(0, Math.min(100, dev));
    var matchScore = Math.round(100 - dev); // 匹配度（0-100）
    return {
      matchScore: matchScore,
      deviation: Math.round(dev),
      matchRate: matchRate,
      evLossAvg: evLossAvg,
      correctCount: correct,
      totalCount: history.length
    };
  },

  // 错题类型分布（按 phase + 错误类型）
  calculateErrorDist: function (history) {
    var L = localization.getString;
    var wrong = history.filter(function (r) { return !r.isCorrect; });
    var groups = {
      preflop_wrong: { name: L('report_phase_preflop') + L('report_error_suffix'), count: 0, color: '#3b82f6' },
      flop_wrong: { name: L('report_phase_flop') + L('report_error_suffix'), count: 0, color: '#10b981' },
      turn_wrong: { name: L('report_phase_turn') + L('report_error_suffix'), count: 0, color: '#f59e0b' },
      river_wrong: { name: L('report_phase_river') + L('report_error_suffix'), count: 0, color: '#ef4444' }
    };
    wrong.forEach(function (r) {
      var ph = r.phase || 'preflop';
      var key = ph + '_wrong';
      if (groups[key]) groups[key].count++;
    });
    var arr = Object.keys(groups).map(function (k) { return groups[k]; });
    var total = arr.reduce(function (s, a) { return s + a.count; }, 0) || 1;
    arr.forEach(function (a) { a.percent = a.count / total; });
    return { items: arr, total: total, totalCount: wrong.length };
  },

  // 决策稳定性：最近 10 手 vs 整体准确率
  calculateConsistency: function (stats, history) {
    var overall = stats.accuracy || 0;
    var recent = history.slice(0, 10);
    var recentCorrect = recent.filter(function (r) { return r.isCorrect; }).length;
    var recentAcc = recent.length > 0 ? recentCorrect / recent.length : 0;
    var diff = recentAcc - overall;
    var trend = diff > 0.05 ? 'up' : (diff < -0.05 ? 'down' : 'stable');
    // EV 稳定性：最近10手 EV 损失标准差（越小越稳）
    var recentEvLoss = recent.map(function (r) { return Math.abs(r.evLoss || 0); });
    var evAvg = recentEvLoss.length ? recentEvLoss.reduce(function (a, b) { return a + b; }, 0) / recentEvLoss.length : 0;
    var variance = 0;
    if (recentEvLoss.length) {
      recentEvLoss.forEach(function (v) { variance += (v - evAvg) * (v - evAvg); });
      variance = Math.sqrt(variance / recentEvLoss.length);
    }
    return {
      overall: overall,
      recent: recentAcc,
      diff: diff,
      trend: trend,
      recentCount: recent.length,
      evAvg: evAvg,
      evStd: variance,
      stabilityScore: Math.max(0, Math.min(100, Math.round(100 - variance * 50)))
    };
  },

  // 位置分组对比：前位 / 中位 / 后位
  calculatePositionGroup: function (stats) {
    var L = localization.getString;
    var byPos = stats.byPosition || {};
    var groups = [
      { name: L('pos_group_early'), positions: ['UTG', 'UTG1', 'MP'], color: '#ef4444' },
      { name: L('pos_group_mid'), positions: ['MP1', 'HJ'], color: '#f59e0b' },
      { name: L('pos_group_late'), positions: ['CO', 'BTN', 'SB', 'BB'], color: '#10b981' }
    ];
    return groups.map(function (g) {
      var total = 0, correct = 0;
      g.positions.forEach(function (p) {
        var s = byPos[p];
        if (s) { total += s.total; correct += s.correct; }
      });
      return {
        name: g.name,
        color: g.color,
        accuracy: total > 0 ? correct / total : 0,
        count: total
      };
    });
  },

  // 累积 EV 曲线（盈亏走势，BB）
  calculateCumulativeEv: function (history) {
    var recent = history.slice(0, 50).reverse(); // 最近50手，旧→新
    var cum = 0;
    var points = recent.map(function (r) {
      cum += -(r.evLoss || 0); // evLoss 为损失，盈利 = -evLoss
      return cum;
    });
    var totalHands = history.length || 1;
    var finalEv = points.length ? points[points.length - 1] : 0;
    var bb100 = finalEv / totalHands * 100;
    var maxV = points.length ? Math.max.apply(null, points.map(function (v) { return Math.abs(v); })) : 1;
    if (maxV === 0) maxV = 1;
    return {
      points: points,
      finalEv: finalEv,
      bb100: bb100,
      handCount: recent.length,
      maxAbs: maxV
    };
  },

  // 阶段行动结构（preflop/flop/turn/river × 弃/被动/进攻 占比）
  calculateStreetAction: function (history) {
    var L = localization.getString;
    var phases = ['preflop', 'flop', 'turn', 'river'];
    var matrix = {};
    phases.forEach(function (p) { matrix[p] = { fold: 0, passive: 0, aggressive: 0, total: 0 }; });
    history.forEach(function (r) {
      var ph = r.phase || 'preflop';
      if (!matrix[ph]) return;
      var act = r.playerAction || '';
      matrix[ph].total++;
      if (act === 'fold') matrix[ph].fold++;
      else if (act === 'check' || act === 'call') matrix[ph].passive++;
      else if (act === 'bet' || act === 'raise' || act === 'all-in') matrix[ph].aggressive++;
    });
    return {
      phases: phases.map(function (p) {
        var m = matrix[p];
        var t = m.total || 1;
        return {
          name: L('report_phase_' + p),
          total: m.total,
          fold: m.fold / t,
          passive: m.passive / t,
          aggressive: m.aggressive / t
        };
      })
    };
  },

  // 六维能力（简化版，参考 stats.calculateRadarData）
  calculateRadar: function (stats, history) {
    var L = localization.getString;
    var clamp = function (v) { return Math.max(0, Math.min(100, Math.round(v))); };

    // 1. 翻前能力
    var pre = stats.byPhase['preflop'];
    var preflop = pre ? clamp(pre.accuracy * 100) : 0;

    // 2. 翻后能力（flop+turn+river 综合）
    var pfTot = 0, pfCor = 0;
    ['flop', 'turn', 'river'].forEach(function (ph) {
      if (stats.byPhase[ph]) { pfTot += stats.byPhase[ph].total; pfCor += stats.byPhase[ph].correct; }
    });
    var postflop = pfTot > 0 ? clamp((pfCor / pfTot) * 100) : 0;

    // 3. 位置感知（均值 - 标准差）
    var posAcc = [];
    for (var p in stats.byPosition) {
      if (stats.byPosition[p].total >= 2) posAcc.push(stats.byPosition[p].accuracy);
    }
    var positionAwareness = 50;
    if (posAcc.length >= 2) {
      var avg = posAcc.reduce(function (a, b) { return a + b; }, 0) / posAcc.length;
      var variance = posAcc.reduce(function (s, a) { return s + (a - avg) * (a - avg); }, 0) / posAcc.length;
      var std = Math.sqrt(variance);
      positionAwareness = clamp(avg * 100 - std * 100);
    } else if (posAcc.length === 1) {
      positionAwareness = clamp(posAcc[0] * 100);
    }

    // 4. 进攻控制（raise/bet/all-in 正确率）
    var agTot = 0, agCor = 0;
    ['raise', 'bet', 'all-in'].forEach(function (a) {
      if (stats.byAction[a]) { agTot += stats.byAction[a].total; agCor += stats.byAction[a].correct; }
    });
    var aggression = agTot > 0 ? clamp((agCor / agTot) * 100) : 0;

    // 5. 耐心（fold 正确率）
    var f = stats.byAction['fold'];
    var patience = f && f.total > 0 ? clamp((f.correct / f.total) * 100) : 0;

    // 6. 一致性（最近10 vs 整体）
    var r10 = history.slice(0, 10);
    var r10Cor = 0;
    r10.forEach(function (r) { if (r.isCorrect) r10Cor++; });
    var r10Acc = r10.length > 0 ? r10Cor / r10.length : 0;
    var consistency = clamp(100 - Math.abs(r10Acc - stats.accuracy) * 200);

    return [
      { name: L('preflop_ability'), value: preflop },
      { name: L('postflop_ability'), value: postflop },
      { name: L('position_awareness'), value: positionAwareness },
      { name: L('aggression_control'), value: aggression },
      { name: L('patience'), value: patience },
      { name: L('consistency'), value: consistency }
    ];
  },

  // 综合评分（0-100）：综合准确率/EV/能力均值/一致性
  calculateOverallScore: function (stats, radar) {
    var accScore = stats.accuracy * 100; // 准确率
    var evScore = Math.max(0, 100 - stats.averageEvLoss * 30); // EV 偏差越小越好
    var radarAvg = radar.reduce(function (s, r) { return s + r.value; }, 0) / radar.length;
    // 加权
    var overall = accScore * 0.45 + evScore * 0.2 + radarAvg * 0.35;
    return Math.max(0, Math.min(100, Math.round(overall)));
  },

  getLevel: function (score) {
    if (score >= 85) return 'S';
    if (score >= 75) return 'A';
    if (score >= 65) return 'B';
    if (score >= 50) return 'C';
    return 'D';
  },

  generateRecommendations: function (weaknesses, stats, proMetrics, gtoDeviation) {
    var L = localization.getString;
    var out = [];

    // 基于 GTO 偏离度的建议
    if (gtoDeviation && gtoDeviation.deviation >= 40) {
      out.push(L('report_focus') + '：' + L('report_focus_deviation'));
    }

    // 基于专业指标的建议
    if (proMetrics && proMetrics.length) {
      proMetrics.forEach(function (m) {
        if (m.name === 'VPIP' && (m.value > 35 || m.value < 15)) {
          out.push(L('report_focus_vpip'));
        } else if (m.name === 'PFR' && (m.value > 28 || m.value < 10)) {
          out.push(L('report_focus_pfr'));
        } else if (m.name === '3-Bet' && (m.value > 18 || m.value < 3)) {
          out.push(L('report_focus_3bet'));
        } else if (m.name === 'F3B' && (m.value > 75 || m.value < 35)) {
          out.push(L('report_focus_f3b'));
        } else if (m.name === 'WTSD' && (m.value > 42 || m.value < 18)) {
          out.push(L('report_focus_wtsd'));
        }
      });
    }

    if (weaknesses.length === 0 && out.length === 0) {
      out.push(L('report_focus') + ' · ' + L('consistency'));
      return out;
    }
    weaknesses.forEach(function (w) {
      // 通过能力 name 关键字匹配建议
      if (w.name === L('preflop_ability')) {
        out.push(L('preflop_ability') + '：' + L('mode_phase_training_desc'));
      } else if (w.name === L('postflop_ability')) {
        out.push(L('postflop_ability') + '：' + L('mode_postflop_training_desc'));
      } else if (w.name === L('position_awareness')) {
        out.push(L('position_awareness') + '：' + L('mode_position_training_desc'));
      } else if (w.name === L('aggression_control')) {
        out.push(L('aggression_control') + '：' + L('mode_3bet_training_desc'));
      } else if (w.name === L('patience')) {
        out.push(L('patience') + '：' + L('mode_weakness_review_desc'));
      } else if (w.name === L('consistency')) {
        out.push(L('consistency') + '：' + L('mode_quick_practice_desc'));
      } else {
        out.push(w.name);
      }
    });
    return out.slice(0, 4);
  },

  generateAttentions: function (stats, history, proMetrics, gtoDeviation) {
    var L = localization.getString;
    var out = [];
    // EV 偏差
    if (stats.averageEvLoss > 1.0) {
      out.push(L('avg_ev_loss') + ' ' + stats.averageEvLoss.toFixed(2) + ' BB，' + L('report_attention_ev'));
    } else if (stats.averageEvLoss < 0.3 && stats.totalPractice >= 20) {
      out.push(L('report_attention_ev_good'));
    } else if (stats.totalPractice > 0) {
      out.push(L('avg_ev_loss') + ' ' + stats.averageEvLoss.toFixed(2) + ' BB');
    }
    // GTO 偏离
    if (gtoDeviation && gtoDeviation.deviation >= 35) {
      out.push(L('report_attention_gto').replace('{0}', gtoDeviation.deviation));
    } else if (gtoDeviation && gtoDeviation.matchScore >= 80) {
      out.push(L('report_attention_gto_good').replace('{0}', gtoDeviation.matchScore));
    }
    // VPIP / PFR 偏离
    if (proMetrics && proMetrics.length) {
      var vpip = proMetrics[0], pfr = proMetrics[1];
      if (vpip && vpip.value > 35) out.push(L('report_attention_vpip_high').replace('{0}', vpip.value));
      if (vpip && vpip.value < 12 && vpip.total >= 5) out.push(L('report_attention_vpip_low').replace('{0}', vpip.value));
      if (pfr && pfr.value > 28) out.push(L('report_attention_pfr_high').replace('{0}', pfr.value));
      var aggro = pfr && vpip ? (vpip.value > 0 ? pfr.value / vpip.value : 0) : 0;
      if (aggro > 0 && aggro < 0.5 && vpip.value > 15) out.push(L('report_attention_passive'));
    }
    // 连胜稳定性
    var streak = 0, maxStreak = 0, temp = 0;
    for (var i = 0; i < history.length; i++) {
      if (history[i].isCorrect) { temp++; if (i === 0) streak = temp; if (temp > maxStreak) maxStreak = temp; }
      else { temp = 0; }
    }
    if (streak < 3 && history.length >= 10) {
      out.push(L('current_streak') + ' ' + streak + ' ' + L('report_attention_streak'));
    } else if (maxStreak >= 5) {
      out.push(L('report_attention_max_streak').replace('{0}', maxStreak));
    }
    if (out.length === 0) out.push(L('report_attention_keep'));
    return out.slice(0, 4);
  },

  generateSummary: function (score, stats, radar, proMetrics, gtoDeviation) {
    var L = localization.getString;
    var level = this.getLevel(score);
    var radarAvg = radar.reduce(function (s, r) { return s + r.value; }, 0) / radar.length;
    var summary = '';
    if (score >= 85) {
      summary = L('report_summary_s').replace('{0}', level);
    } else if (score >= 75) {
      summary = L('report_summary_a').replace('{0}', level);
    } else if (score >= 65) {
      summary = L('report_summary_b').replace('{0}', level);
    } else if (score >= 50) {
      summary = L('report_summary_c').replace('{0}', level);
    } else {
      summary = L('report_summary_d').replace('{0}', level);
    }
    summary += L('report_summary_tail')
      .replace('{0}', Math.round(stats.accuracy * 100))
      .replace('{1}', Math.round(radarAvg));
    if (gtoDeviation) {
      summary += L('report_summary_gto').replace('{0}', gtoDeviation.matchScore);
    }
    return summary;
  },

  formatDate: function (d) {
    var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
      + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  },

  // ============ Canvas 绘制 ============
  drawReport: function () {
    var self = this;
    var query = wx.createSelectorQuery();
    query.select('#reportCanvas').node().exec(function (res) {
      if (!res || !res[0] || !res[0].node) {
        // Canvas 未就绪，稍后重试一次
        setTimeout(function () { self.drawReport(); }, 120);
        return;
      }
      var canvas = res[0].node;
      var ctx = canvas.getContext('2d');
      // 加载小程序码（本地静态资源，离线可用），加载完成后整体绘制
      var img = canvas.createImage();
      var start = function (qrImg) { self.paintReport(canvas, ctx, qrImg); };
      img.onload = function () { start(img); };
      img.onerror = function () { start(null); }; // 加载失败则跳过二维码
      img.src = '/assets/images/qrcode.jpg';
    });
  },

  // 报告长图整体绘制（qrImg 为小程序码 Image，可为 null）
  paintReport: function (canvas, ctx, qrImg) {
    var self = this;
    var scale = self.scale;
    var dpr = self.dpr;
    var widthPx = self.data.canvasWidth;
    var heightPx = self.data.canvasHeight;
    canvas.width = Math.round(widthPx * dpr);
    canvas.height = Math.round(heightPx * dpr);
    ctx.scale(dpr, dpr);

    // rpx -> px 转换
    function R(v) { return v * scale; }

    // 清屏 + 背景
    ctx.clearRect(0, 0, widthPx, heightPx);
    ctx.fillStyle = '#0c1712';
    ctx.fillRect(0, 0, widthPx, heightPx);

    var y = 0;
    var report = self.report;
    var T = self.data.texts;

      // 顶部金色装饰条
      var gradTop = ctx.createLinearGradient(0, 0, widthPx, 0);
      gradTop.addColorStop(0, 'rgba(217,184,92,0)');
      gradTop.addColorStop(0.5, '#d9b85c');
      gradTop.addColorStop(1, 'rgba(217,184,92,0)');
      ctx.fillStyle = gradTop;
      ctx.fillRect(0, 0, widthPx, R(4));

      y = self.drawTopHeader(ctx, R, 0, report, T, qrImg);
      self._sectionIndex = 0;
      var cardX = R(16);
      var cardW = R(750 - 32);
      var CARD_GAP = R(18);
      // 区块卡片：先画内容，再按实际高度精确描边，杜绝卡片错位重叠；卡片之间留 18rpx 间距
      function section(fn) {
        var prevY = y + CARD_GAP;
        y = fn(ctx, R, prevY, report, T, canvas, dpr);
        self.drawCardFrame(ctx, R, cardX, prevY, cardW, y - prevY);
        y += CARD_GAP;
      }

      function s(fn) {
        section(function (c, R2, y0, rep, T2) { return fn(c, R2, y0, rep, T2); });
      }
      s(function (c, R2, y0, rep, T2) { return self.drawOverallScore(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawRadarSection(c, R2, y0, rep, T2, canvas, dpr); });
      s(function (c, R2, y0, rep, T2) { return self.drawStageCompareSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawEvLossSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawTrendSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawConsistencySection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawHeatmapSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawActionSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawErrorDistSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawGtoDeviationSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawProMetricsSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawPositionGroupSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawCumulativeEvSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawStreetActionSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawListSection(c, R2, y0, rep, T2, 'strengths', T2.report_strengths, '#10b981'); });
      s(function (c, R2, y0, rep, T2) { return self.drawListSection(c, R2, y0, rep, T2, 'weaknesses', T2.report_weaknesses, '#ef4444'); });
      s(function (c, R2, y0, rep, T2) { return self.drawFocusSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawAttentionSection(c, R2, y0, rep, T2); });
      s(function (c, R2, y0, rep, T2) { return self.drawSummarySection(c, R2, y0, rep, T2); });

      // 底部独立品牌水印区：先画金色分隔线，水印文字整体上移居中，完整露出不被遮挡
      var wmY = y + R(24);
      var wmGrad = ctx.createLinearGradient(0, 0, widthPx, 0);
      wmGrad.addColorStop(0, 'rgba(217,184,92,0)');
      wmGrad.addColorStop(0.5, 'rgba(217,184,92,0.35)');
      wmGrad.addColorStop(1, 'rgba(217,184,92,0)');
      ctx.strokeStyle = wmGrad;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(R(24), wmY);
      ctx.lineTo(R(750 - 24), wmY);
      ctx.stroke();
      ctx.fillStyle = '#d9b85c';
      ctx.font = 'bold ' + Math.round(R(24)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GTO 策略训练', widthPx / 2, wmY + R(30));
      ctx.fillStyle = 'rgba(148,163,184,0.7)';
      ctx.font = Math.round(R(15)) + 'px sans-serif';
      ctx.fillText(T.report_open_app + ' · ' + report.generatedAt, widthPx / 2, wmY + R(62));
  },

  // 通用：绘制区块标题（金色竖条 + 文字 + 右侧序号徽章）
  drawSectionTitle: function (ctx, R, x, y, text) {
    this._sectionIndex = (this._sectionIndex || 0) + 1;
    var idx = this._sectionIndex;
    var idxStr = idx < 10 ? '0' + idx : '' + idx;
    var barH = R(26);
    // 金色竖条（带渐变）
    var barGrad = ctx.createLinearGradient(0, y, 0, y + barH);
    barGrad.addColorStop(0, '#f5d97a');
    barGrad.addColorStop(1, '#b8923f');
    ctx.fillStyle = barGrad;
    ctx.fillRect(x, y + R(2), R(6), barH);
    // 标题文字
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold ' + Math.round(R(26)) + 'px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + R(16), y + R(15));
    // 右侧序号徽章
    var badgeW = R(48);
    var badgeH = R(28);
    var badgeX = x + R(750 - 48) - badgeW;
    var badgeY = y + R(1);
    this.drawRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, R(8));
    var bGrad = ctx.createLinearGradient(0, badgeY, 0, badgeY + badgeH);
    bGrad.addColorStop(0, 'rgba(217,184,92,0.22)');
    bGrad.addColorStop(1, 'rgba(217,184,92,0.08)');
    ctx.fillStyle = bGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,184,92,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f5d97a';
    ctx.font = 'bold ' + Math.round(R(16)) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(idxStr, badgeX + badgeW / 2, badgeY + badgeH / 2);
    return y + R(50);
  },

  // 圆角矩形路径
  drawRoundRect: function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    if (r < 0) r = 0;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  },

  // 区块卡片精确描边（内容绘制完成后调用，高度 = 实际内容高度，杜绝错位重叠）
  drawCardFrame: function (ctx, R, x, y, w, h) {
    if (!w || !h) return;
    var grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, 'rgba(217,184,92,0.07)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.03)');
    grad.addColorStop(1, 'rgba(217,184,92,0.05)');
    this.drawRoundRect(ctx, x, y, w, h, R(14));
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,184,92,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
  },

  // 顶部标题区（右上角可选绘制小程序码）
  drawTopHeader: function (ctx, R, y0, report, T, qrImg) {
    var pad = R(24);
    var y = y0 + R(20);

    // 标题（前面带 ◈ 装饰符号，与底部保存卡片图标呼应）
    ctx.fillStyle = '#d9b85c';
    ctx.font = 'bold ' + Math.round(R(30)) + 'px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('◈', pad, y + R(3));
    ctx.font = 'bold ' + Math.round(R(36)) + 'px sans-serif';
    ctx.fillText(T.report_open_app, pad + R(36), y);
    y += R(46);

    // 副标题
    ctx.fillStyle = '#94a3b8';
    ctx.font = Math.round(R(22)) + 'px sans-serif';
    ctx.fillText(T.report_subtitle, pad, y);
    y += R(34);

    // 元信息行
    var meta1 = T.report_generated_at + '：' + report.generatedAt;
    var meta2 = T.report_level + '：' + report.level;
    var meta3 = T.report_handed_count + '：' + report.totalPractice;

    ctx.fillStyle = '#cbd5e1';
    ctx.font = Math.round(R(20)) + 'px sans-serif';
    ctx.fillText(meta1, pad, y);
    y += R(28);
    ctx.fillText(meta2, pad, y);
    ctx.textAlign = 'right';
    ctx.fillText(meta3, R(750 - 24), y);
    ctx.textAlign = 'left';

    // 最右侧：小程序码（底板颜色自动取二维码四角平均色 + 二维码 + 扫码提示）
    if (qrImg) {
      var qrSize = R(88);
      var qrX = R(750 - 24) - qrSize;
      var qrY = y0 + R(12);
      var padIn = R(6);
      var qrW = qrSize - padIn * 2;
      // 先绘制图片，用于从四角采样背景色
      ctx.drawImage(qrImg, qrX + padIn, qrY + padIn, qrW, qrW);
      var bgColor = 'rgba(255,255,255,0.94)';
      try {
        // getImageData 使用物理像素坐标（不受 scale 影响），需乘 dpr
        var dpr2 = this.dpr || 2;
        var sw = Math.round(qrW * dpr2);
        var px = ctx.getImageData(Math.round((qrX + padIn) * dpr2), Math.round((qrY + padIn) * dpr2), sw, sw).data;
        var last = sw - 1;
        var corners = [0, last * 4, last * sw * 4, (last * sw + last) * 4];
        var sr = 0, sg = 0, sb = 0;
        for (var ci = 0; ci < 4; ci++) {
          sr += px[corners[ci]];
          sg += px[corners[ci] + 1];
          sb += px[corners[ci] + 2];
        }
        if (sr + sg + sb > 20) {
          bgColor = 'rgba(' + Math.round(sr / 4) + ',' + Math.round(sg / 4) + ',' + Math.round(sb / 4) + ',0.94)';
        }
      } catch (e) {}
      // 用采样色画底板，再重画二维码
      ctx.fillStyle = bgColor;
      this.drawRoundRect(ctx, qrX, qrY, qrSize, qrSize, R(10));
      ctx.fill();
      ctx.drawImage(qrImg, qrX + padIn, qrY + padIn, qrW, qrW);
      ctx.fillStyle = '#94a3b8';
      ctx.font = Math.round(R(13)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(T.report_scan_qr, qrX + qrSize / 2, qrY + qrSize + R(4));
    }

    return y0 + R(170); // 固定区块高度
  },

  // 综合评分区
  drawOverallScore: function (ctx, R, y0, report, T) {
    var pad = R(24);
    var cx = pad + R(60);
    var radius = R(46);
    var score = report.overallScore;

    // 标题
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_overall_score);

    // 圆心位置：在 section title 下方居中
    var cy = y0 + R(60);

    // 背景圆环
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = R(10);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // 进度圆环（金色渐变）
    var startAng = -Math.PI / 2;
    var endAng = startAng + Math.PI * 2 * (score / 100);
    var ringGrad = ctx.createLinearGradient(cx - radius, cy, cx + radius, cy);
    ringGrad.addColorStop(0, '#d9b85c');
    ringGrad.addColorStop(1, '#d97742');
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = R(10);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAng, endAng);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // 中央分数
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold ' + Math.round(R(40)) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(score), cx, cy);

    // 右侧：准确率 + EV（value 按标签实际宽度定位，杜绝长标签与数值重叠）
    var rx = pad + R(150);
    ctx.textAlign = 'left';
    ctx.font = Math.round(R(20)) + 'px sans-serif';
    var lblW = Math.max(ctx.measureText(T.accuracy).width, ctx.measureText(T.avg_ev_loss).width);
    var valueX = rx + lblW + R(16);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(T.accuracy, rx, cy - R(20));
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold ' + Math.round(R(26)) + 'px sans-serif';
    ctx.fillText(Math.round(report.accuracy * 100) + '%', valueX, cy - R(20));

    ctx.fillStyle = '#94a3b8';
    ctx.font = Math.round(R(20)) + 'px sans-serif';
    ctx.fillText(T.avg_ev_loss, rx, cy + R(20));
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold ' + Math.round(R(26)) + 'px sans-serif';
    ctx.fillText(report.stats.averageEvLoss.toFixed(2) + 'BB', valueX, cy + R(20));

    // 段位标识（移到圆环下方，不与右侧数据文字挤在同一水平带）
    ctx.fillStyle = '#d9b85c';
    ctx.font = 'bold ' + Math.round(R(22)) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(report.level + ' ' + T.report_level, cx, cy + radius + R(18));

    return y0 + R(158);
  },

  // 雷达图
  drawRadarSection: function (ctx, R, y0, report, T, canvas, dpr) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_radar);

    var chartH = R(240);
    var cx = R(375);
    var cy = y0 + chartH / 2;
    var radius = R(90);
    var data = report.radar;
    var sides = data.length;
    var angStep = (Math.PI * 2) / sides;

    // 5 层网格
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (var l = 1; l <= 5; l++) {
      var rr = (radius * l) / 5;
      ctx.beginPath();
      for (var s = 0; s < sides; s++) {
        var a = -Math.PI / 2 + s * angStep;
        var x = cx + rr * Math.cos(a);
        var y = cy + rr * Math.sin(a);
        if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
    // 轴线
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    for (var ax = 0; ax < sides; ax++) {
      var ang = -Math.PI / 2 + ax * angStep;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + radius * Math.cos(ang), cy + radius * Math.sin(ang));
      ctx.stroke();
    }
    // 数据多边形（金色填充）
    ctx.beginPath();
    for (var d = 0; d < data.length; d++) {
      var v = data[d].value;
      var dang = -Math.PI / 2 + d * angStep;
      var dr = (radius * v) / 100;
      var dx = cx + dr * Math.cos(dang);
      var dy = cy + dr * Math.sin(dang);
      if (d === 0) ctx.moveTo(dx, dy); else ctx.lineTo(dx, dy);
    }
    ctx.closePath();
    var radGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    radGrad.addColorStop(0, 'rgba(217,184,92,0.55)');
    radGrad.addColorStop(1, 'rgba(201,164,92,0.18)');
    ctx.fillStyle = radGrad;
    ctx.fill();
    ctx.strokeStyle = '#d9b85c';
    ctx.lineWidth = R(2);
    ctx.stroke();
    // 数据点
    ctx.fillStyle = '#d97742';
    for (var p = 0; p < data.length; p++) {
      var pv = data[p].value;
      var pa = -Math.PI / 2 + p * angStep;
      var pr = (radius * pv) / 100;
      ctx.beginPath();
      ctx.arc(cx + pr * Math.cos(pa), cy + pr * Math.sin(pa), R(3.5), 0, Math.PI * 2);
      ctx.fill();
    }
    // 标签 + 数值
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var li = 0; li < data.length; li++) {
      var la = -Math.PI / 2 + li * angStep;
      var lr = radius + R(16);
      var lx = cx + lr * Math.cos(la);
      var ly = cy + lr * Math.sin(la);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = Math.round(R(18)) + 'px sans-serif';
      ctx.fillText(data[li].name, lx, ly - R(8));
      ctx.fillStyle = '#d9b85c';
      ctx.font = 'bold ' + Math.round(R(18)) + 'px sans-serif';
      ctx.fillText(String(data[li].value), lx, ly + R(12));
    }

    return y0 + chartH + R(34);
  },

  // 趋势分析折线图
  drawTrendSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_trend_analysis);

    var chartH = R(170);
    var chartW = R(750 - 48);
    var x0 = pad;
    var y0c = y0;
    var data = report.trendScores;

    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    // 4 条横线
    for (var g = 0; g <= 4; g++) {
      var gy = y0c + (chartH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + chartW, gy);
      ctx.stroke();
    }

    if (data.length > 0) {
      var maxV = 100;
      var avg = data.reduce(function (a, b) { return a + b; }, 0) / data.length;

      // 平均线
      var avgY = y0c + chartH - (chartH * avg / maxV);
      ctx.strokeStyle = 'rgba(245,158,11,0.55)';
      ctx.lineWidth = R(1.5);
      ctx.setLineDash([R(6), R(4)]);
      ctx.beginPath();
      ctx.moveTo(x0, avgY);
      ctx.lineTo(x0 + chartW, avgY);
      ctx.stroke();
      ctx.setLineDash([]);
      // 平均线标签
      ctx.fillStyle = 'rgba(245,158,11,0.9)';
      ctx.font = Math.round(R(16)) + 'px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('avg ' + avg.toFixed(1), x0 + chartW, avgY - R(2));

      // 折线
      if (data.length >= 1) {
        ctx.beginPath();
        for (var i = 0; i < data.length; i++) {
          var px = x0 + (i === 0 || data.length === 1 ? 0 : (chartW * i) / (data.length - 1));
          var py = y0c + chartH - (chartH * data[i] / maxV);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.lineTo(x0 + (data.length === 1 ? 0 : chartW), y0c + chartH);
        ctx.lineTo(x0, y0c + chartH);
        ctx.closePath();
        var fillGrad = ctx.createLinearGradient(0, y0c, 0, y0c + chartH);
        fillGrad.addColorStop(0, 'rgba(217,184,92,0.4)');
        fillGrad.addColorStop(1, 'rgba(217,184,92,0)');
        ctx.fillStyle = fillGrad;
        ctx.fill();

        ctx.beginPath();
        for (var j = 0; j < data.length; j++) {
          var jx = x0 + (j === 0 || data.length === 1 ? 0 : (chartW * j) / (data.length - 1));
          var jy = y0c + chartH - (chartH * data[j] / maxV);
          if (j === 0) ctx.moveTo(jx, jy); else ctx.lineTo(jx, jy);
        }
        ctx.strokeStyle = '#d9b85c';
        ctx.lineWidth = R(2);
        ctx.stroke();

        // 数据点
        ctx.fillStyle = '#d97742';
        for (var k = 0; k < data.length; k++) {
          var kx = x0 + (k === 0 || data.length === 1 ? 0 : (chartW * k) / (data.length - 1));
          var ky = y0c + chartH - (chartH * data[k] / maxV);
          ctx.beginPath();
          ctx.arc(kx, ky, R(2.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      ctx.fillStyle = 'rgba(148,163,184,0.6)';
      ctx.font = Math.round(R(18)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('—', R(375), y0c + chartH / 2);
    }

    return y0 + chartH + R(34);
  },

  // 翻前/翻后能力对比柱状图
  drawStageCompareSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_stage_compare);

    var chartH = R(170);
    var chartW = R(750 - 48);
    var x0 = pad;
    var y0c = y0;
    var data = report.stageCompare;
    var barW = R(120);
    var gap = (chartW - barW * data.length) / (data.length + 1);
    var baseY = y0c + chartH - R(30);
    // 数值文本不允许进入标题区（顶部预留 8rpx 安全边距）
    var valueTopLimit = y0c + R(8);

    // 背景网格
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var gy = y0c + (chartH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + chartW, gy);
      ctx.stroke();
    }

    // 柱子
    for (var i = 0; i < data.length; i++) {
      var d = data[i];
      var bx = x0 + gap + i * (barW + gap);
      var bh = (chartH - R(30)) * d.accuracy;
      var by = baseY - bh;
      // 渐变
      var grad = ctx.createLinearGradient(0, by, 0, baseY);
      grad.addColorStop(0, d.color);
      grad.addColorStop(1, 'rgba(' + this.hexToRgb(d.color) + ',0.4)');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, barW, bh);
      // 数值
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold ' + Math.round(R(24)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(Math.round(d.accuracy * 100) + '%', bx + barW / 2, Math.max(by - R(4), valueTopLimit));
      // 名称
      ctx.fillStyle = '#cbd5e1';
      ctx.font = Math.round(R(18)) + 'px sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(d.name, bx + barW / 2, baseY + R(4));
      // 手数
      ctx.fillStyle = '#64748b';
      ctx.font = Math.round(R(15)) + 'px sans-serif';
      ctx.fillText(T.report_handed_count + ' ' + d.count, bx + barW / 2, baseY + R(38));
    }

    return y0 + chartH + R(30);
  },

  // EV 损失分布柱状图
  drawEvLossSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_ev_loss_dist);

    var chartH = R(170);
    var chartW = R(750 - 48);
    var x0 = pad;
    var y0c = y0;
    var data = report.evLossByPhase;
    var barW = R(80);
    var gap = (chartW - barW * data.length) / (data.length + 1);
    var baseY = y0c + chartH - R(30);
    var maxV = Math.max.apply(null, data.map(function (d) { return d.avgEvLoss; }).concat([0.5]));
    // 数值文本不允许进入标题区（顶部预留 8rpx 安全边距）
    var valueTopLimit = y0c + R(8);

    // 背景网格
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var gy = y0c + (chartH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + chartW, gy);
      ctx.stroke();
    }
    // Y 轴刻度（紧凑数字，避免伸入柱子区域）
    ctx.fillStyle = '#64748b';
    ctx.font = Math.round(R(12)) + 'px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (var s = 0; s <= 4; s++) {
      var sy = y0c + (chartH * s) / 4;
      var sv = (maxV * (4 - s) / 4).toFixed(1);
      ctx.fillText(sv, x0, sy);
    }

    // 柱子
    for (var i = 0; i < data.length; i++) {
      var d = data[i];
      var bx = x0 + gap + i * (barW + gap);
      var bh = (chartH - R(20)) * (d.avgEvLoss / maxV);
      var by = baseY - bh;
      var grad = ctx.createLinearGradient(0, by, 0, baseY);
      grad.addColorStop(0, d.color);
      grad.addColorStop(1, 'rgba(' + this.hexToRgb(d.color) + ',0.4)');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, barW, bh);
      // 数值
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold ' + Math.round(R(18)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(d.avgEvLoss.toFixed(2), bx + barW / 2, Math.max(by - R(4), valueTopLimit));
      // 名称
      ctx.fillStyle = '#cbd5e1';
      ctx.font = Math.round(R(17)) + 'px sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(d.name, bx + barW / 2, baseY + R(4));
      // 手数
      ctx.fillStyle = '#64748b';
      ctx.font = Math.round(R(14)) + 'px sans-serif';
      ctx.fillText(d.count + T.report_hands_suffix, bx + barW / 2, baseY + R(38));
    }

    return y0 + chartH + R(30);
  },

  // 错题类型分布饼图
  drawErrorDistSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_error_dist);

    var chartH = R(180);
    var cx = R(180);
    var cy = y0 + chartH / 2;
    var radius = R(70);
    var ed = report.errorDist;
    var items = ed.items.filter(function (a) { return a.count > 0; });

    if (items.length === 0) {
      ctx.fillStyle = 'rgba(148,163,184,0.6)';
      ctx.font = Math.round(R(18)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(T.report_no_error, cx, cy);
    } else {
      var start = -Math.PI / 2;
      for (var i = 0; i < items.length; i++) {
        var a = items[i];
        var span = Math.PI * 2 * a.percent;
        var end = start + span;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, start, end);
        ctx.closePath();
        ctx.fillStyle = a.color;
        ctx.fill();
        ctx.strokeStyle = '#0c1712';
        ctx.lineWidth = R(2);
        ctx.stroke();
        start = end;
      }
      // 饼中央留空（错题总数移到饼图下方，避免与扇区文字重叠）
    }

    // 右侧图例
    var lgX = R(310);
    var lgY = y0 + R(20);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    var lineH = R(28);
    items.forEach(function (a, idx) {
      var ly = lgY + idx * lineH;
      ctx.fillStyle = a.color;
      ctx.fillRect(lgX, ly - R(6), R(16), R(12));
      ctx.fillStyle = '#cbd5e1';
      ctx.font = Math.round(R(17)) + 'px sans-serif';
      ctx.fillText(a.name, lgX + R(24), ly);
      ctx.fillStyle = '#d9b85c';
      ctx.font = 'bold ' + Math.round(R(17)) + 'px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(a.count + ' (' + Math.round(a.percent * 100) + '%)', R(750 - 24), ly);
      ctx.textAlign = 'left';
    });

    // 错题总数（移到饼图下方，避免与饼图重叠）
    if (items.length > 0) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold ' + Math.round(R(24)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(T.report_error_total + ' ' + ed.totalCount, cx, y0 + chartH + R(24));
    }

    return y0 + chartH + R(60);
  },

  // GTO 偏离度仪表盘
  drawGtoDeviationSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_gto_deviation);

    var chartH = R(170);
    var cx = R(200);
    var cy = y0 + chartH - R(20);
    var radius = R(90);
    var gto = report.gtoDeviation;
    var matchScore = gto.matchScore;

    // 半圆背景（180°，从左到右）
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = R(16);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI, Math.PI * 2);
    ctx.stroke();

    // 进度弧（按 matchScore）
    var endAng = Math.PI + Math.PI * (matchScore / 100);
    var arcGrad = ctx.createLinearGradient(cx - radius, cy, cx + radius, cy);
    if (matchScore >= 80) {
      arcGrad.addColorStop(0, '#10b981');
      arcGrad.addColorStop(1, '#3b82f6');
    } else if (matchScore >= 60) {
      arcGrad.addColorStop(0, '#f59e0b');
      arcGrad.addColorStop(1, '#d9b85c');
    } else {
      arcGrad.addColorStop(0, '#ef4444');
      arcGrad.addColorStop(1, '#f59e0b');
    }
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = R(16);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI, endAng);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // 中央数值（移到仪表盘下方，避免与弧线/标签重叠）
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold ' + Math.round(R(40)) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(matchScore), cx, cy + R(24));
    ctx.fillStyle = '#94a3b8';
    ctx.font = Math.round(R(16)) + 'px sans-serif';
    ctx.fillText(T.report_gto_match, cx, cy + R(58));

    // 右侧详情
    var rx = R(320);
    var ry = y0 + R(20);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    var lineH = R(30);
    var details = [
      { label: T.report_gto_match, value: Math.round(gto.matchRate * 100) + '%', color: '#10b981' },
      { label: T.report_gto_deviation_label, value: gto.deviation + '%', color: '#ef4444' },
      { label: T.report_correct_count, value: gto.correctCount + '/' + gto.totalCount, color: '#d9b85c' },
      { label: T.avg_ev_loss, value: gto.evLossAvg.toFixed(2) + 'BB', color: '#f59e0b' }
    ];
    details.forEach(function (d, idx) {
      var dy = ry + idx * lineH;
      ctx.fillStyle = '#94a3b8';
      ctx.font = Math.round(R(18)) + 'px sans-serif';
      ctx.fillText(d.label, rx, dy);
      ctx.fillStyle = d.color;
      ctx.font = 'bold ' + Math.round(R(20)) + 'px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(d.value, R(750 - 24), dy);
      ctx.textAlign = 'left';
    });

    return y0 + chartH + R(60);
  },

  // 专业扑克指标（VPIP/PFR/3-Bet/F3B/WTSD）
  drawProMetricsSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_pro_metrics);

    var chartH = R(180);
    var data = report.proMetrics;
    var colW = (R(750 - 48)) / data.length;
    var baseY = y0 + chartH - R(35);
    // 数值文本不允许进入标题区（顶部预留 8rpx 安全边距）
    var valueTopLimit = y0 + R(8);

    // 背景网格
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var gy = y0 + (chartH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(pad, gy);
      ctx.lineTo(pad + R(750 - 48), gy);
      ctx.stroke();
    }

    data.forEach(function (d, i) {
      var cx = pad + i * colW + colW / 2;
      var barW = R(40);
      var bh = (chartH - R(35)) * (d.value / 100);
      var by = baseY - bh;
      // 柱
      var grad = ctx.createLinearGradient(0, by, 0, baseY);
      grad.addColorStop(0, d.color);
      grad.addColorStop(1, 'rgba(' + this.hexToRgb(d.color) + ',0.4)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - barW / 2, by, barW, bh);
      // 数值
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold ' + Math.round(R(22)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(d.value + '%', cx, Math.max(by - R(4), valueTopLimit));
      // 名称
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold ' + Math.round(R(18)) + 'px sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(d.name, cx, baseY + R(4));
      // 理想范围
      ctx.fillStyle = '#64748b';
      ctx.font = Math.round(R(14)) + 'px sans-serif';
      ctx.fillText('理想 ' + d.ideal, cx, baseY + R(38));
    }, this);

    return y0 + chartH + R(34);
  },

  // 决策稳定性：整体 vs 最近10手 双柱对比 + EV 波动
  drawConsistencySection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_consistency);

    var chartH = R(160);
    var chartW = R(750 - 48);
    var data = report.consistency;
    var barW = R(160);
    var gap = (chartW - barW * 2) / 3;
    var baseY = y0 + chartH - R(30);
    // 数值文本不允许进入标题区（顶部预留 8rpx 安全边距）
    var valueTopLimit = y0 + R(8);

    // 背景网格
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var gy = y0 + (chartH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(pad, gy);
      ctx.lineTo(pad + chartW, gy);
      ctx.stroke();
    }

    var items = [
      { label: T.report_consistency_overall, value: data.overall, color: '#3b82f6' },
      { label: T.report_consistency_recent, value: data.recent, color: '#d9b85c' }
    ];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var bx = pad + gap + i * (barW + gap);
      var bh = (chartH - R(30)) * it.value;
      var by = baseY - bh;
      var grad = ctx.createLinearGradient(0, by, 0, baseY);
      grad.addColorStop(0, it.color);
      grad.addColorStop(1, 'rgba(' + this.hexToRgb(it.color) + ',0.4)');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, barW, bh);
      // 数值
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold ' + Math.round(R(26)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(Math.round(it.value * 100) + '%', bx + barW / 2, Math.max(by - R(4), valueTopLimit));
      // 标签
      ctx.fillStyle = '#cbd5e1';
      ctx.font = Math.round(R(18)) + 'px sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(it.label, bx + barW / 2, baseY + R(4));
    }
    // 手数
    ctx.fillStyle = '#64748b';
    ctx.font = Math.round(R(15)) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(T.report_handed_count + ' ' + data.recentCount, pad + gap + barW + gap + barW / 2, baseY + R(38));

    // 右上角趋势标注
    var trendText = data.trend === 'up' ? '↑ ' + T.report_trend_up
      : data.trend === 'down' ? '↓ ' + T.report_trend_down
      : '→ ' + T.report_trend_stable;
    var trendColor = data.trend === 'up' ? '#10b981'
      : data.trend === 'down' ? '#ef4444' : '#94a3b8';
    ctx.fillStyle = trendColor;
    ctx.font = 'bold ' + Math.round(R(20)) + 'px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(trendText, pad + chartW, y0 + R(4));

    // 稳定性得分（放图表下方右侧，避免与柱子重叠）
    ctx.fillStyle = '#94a3b8';
    ctx.font = Math.round(R(16)) + 'px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(T.report_stability_score + ': ' + data.stabilityScore, pad + chartW, baseY + R(38));

    return y0 + chartH + R(30);
  },

  // 位置分组对比：前位 / 中位 / 后位 柱状图
  drawPositionGroupSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_position_group);

    var chartH = R(170);
    var chartW = R(750 - 48);
    var data = report.positionGroup;
    var barW = R(140);
    var gap = (chartW - barW * data.length) / (data.length + 1);
    var baseY = y0 + chartH - R(30);
    // 数值文本不允许进入标题区（顶部预留 8rpx 安全边距）
    var valueTopLimit = y0 + R(8);

    // 背景网格
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var gy = y0 + (chartH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(pad, gy);
      ctx.lineTo(pad + chartW, gy);
      ctx.stroke();
    }

    for (var i = 0; i < data.length; i++) {
      var d = data[i];
      var bx = pad + gap + i * (barW + gap);
      var bh = (chartH - R(30)) * d.accuracy;
      var by = baseY - bh;
      var grad = ctx.createLinearGradient(0, by, 0, baseY);
      grad.addColorStop(0, d.color);
      grad.addColorStop(1, 'rgba(' + this.hexToRgb(d.color) + ',0.4)');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, barW, bh);
      // 数值
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold ' + Math.round(R(24)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(Math.round(d.accuracy * 100) + '%', bx + barW / 2, Math.max(by - R(4), valueTopLimit));
      // 名称
      ctx.fillStyle = '#cbd5e1';
      ctx.font = Math.round(R(18)) + 'px sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(d.name, bx + barW / 2, baseY + R(4));
      // 手数
      ctx.fillStyle = '#64748b';
      ctx.font = Math.round(R(15)) + 'px sans-serif';
      ctx.fillText(T.report_handed_count + ' ' + d.count, bx + barW / 2, baseY + R(38));
    }

    // 说明文字（移到图表下方，避免与柱子重叠）
    ctx.fillStyle = '#94a3b8';
    ctx.font = Math.round(R(15)) + 'px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(T.report_position_group_tip, pad, y0 + chartH + R(36));

    return y0 + chartH + R(58);
  },

  // 累积 EV 曲线（盈亏走势）
  drawCumulativeEvSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_cumulative_ev);

    var chartH = R(160);
    var chartW = R(750 - 48);
    var data = report.cumulativeEv;
    var pts = data.points;
    var zeroY = y0 + chartH / 2;
    var maxAbs = data.maxAbs;

    // 背景网格
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var gy = y0 + (chartH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(pad, gy);
      ctx.lineTo(pad + chartW, gy);
      ctx.stroke();
    }
    // 0 轴
    ctx.strokeStyle = 'rgba(148,163,184,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, zeroY);
    ctx.lineTo(pad + chartW, zeroY);
    ctx.stroke();

    if (pts.length > 1) {
      var dx = chartW / (pts.length - 1);
      var isPos = data.finalEv >= 0;
      var lineColor = isPos ? '#10b981' : '#ef4444';
      var fillColor = isPos ? 'rgba(16,185,129,0.18)' : 'rgba(239,68,68,0.18)';
      // 填充
      ctx.beginPath();
      pts.forEach(function (v, i) {
        var px = pad + i * dx;
        var py = zeroY - (v / maxAbs) * (chartH / 2 - R(10));
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.lineTo(pad + (pts.length - 1) * dx, zeroY);
      ctx.lineTo(pad, zeroY);
      ctx.closePath();
      ctx.fillStyle = fillColor;
      ctx.fill();
      // 折线
      ctx.beginPath();
      pts.forEach(function (v, i) {
        var px = pad + i * dx;
        var py = zeroY - (v / maxAbs) * (chartH / 2 - R(10));
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = R(2.5);
      ctx.stroke();
      // 末点
      var lastX = pad + (pts.length - 1) * dx;
      var lastY = zeroY - (pts[pts.length - 1] / maxAbs) * (chartH / 2 - R(10));
      ctx.beginPath();
      ctx.arc(lastX, lastY, R(4), 0, Math.PI * 2);
      ctx.fillStyle = lineColor;
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(148,163,184,0.6)';
      ctx.font = Math.round(R(16)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(T.report_no_data, pad + chartW / 2, zeroY);
    }
    // 标注（累计 EV 放图表下方，避免与折线/顶部重叠）
    ctx.fillStyle = data.finalEv >= 0 ? '#10b981' : '#ef4444';
    ctx.font = 'bold ' + Math.round(R(22)) + 'px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText((data.finalEv >= 0 ? '+' : '') + data.finalEv.toFixed(1) + ' BB', pad, y0 + chartH + R(36));
    ctx.fillStyle = '#94a3b8';
    ctx.font = Math.round(R(15)) + 'px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('BB/100: ' + data.bb100.toFixed(2), pad + chartW, y0 + chartH + R(36));

    return y0 + chartH + R(60);
  },

  // 阶段行动结构（堆叠柱状图）
  drawStreetActionSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_street_action);

    var chartH = R(160);
    var chartW = R(750 - 48);
    var data = report.streetAction.phases;
    var barW = R(120);
    var gap = (chartW - barW * data.length) / (data.length + 1);
    var baseY = y0 + chartH - R(30);
    var colors = { fold: '#6b7280', passive: '#3b82f6', aggressive: '#ef4444' };

    // 背景网格
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var gy = y0 + (chartH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(pad, gy);
      ctx.lineTo(pad + chartW, gy);
      ctx.stroke();
    }

    data.forEach(function (d, i) {
      var bx = pad + gap + i * (barW + gap);
      var cy = baseY;
      var h = chartH - R(30);
      var segs = [
        { v: d.fold, c: colors.fold },
        { v: d.passive, c: colors.passive },
        { v: d.aggressive, c: colors.aggressive }
      ];
      segs.forEach(function (s) {
        var sh = h * s.v;
        ctx.fillStyle = s.c;
        ctx.fillRect(bx, cy - sh, barW, sh);
        cy -= sh;
      });
      // 名称
      ctx.fillStyle = '#cbd5e1';
      ctx.font = Math.round(R(17)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(d.name, bx + barW / 2, baseY + R(4));
      // 手数
      ctx.fillStyle = '#64748b';
      ctx.font = Math.round(R(14)) + 'px sans-serif';
      ctx.fillText(d.total + T.report_hands_suffix, bx + barW / 2, baseY + R(38));
    });

    // 图例（移到图表下方，避免与柱子重叠）
    var legends = [
      { label: T.report_action_fold, c: colors.fold },
      { label: T.report_action_passive, c: colors.passive },
      { label: T.report_action_aggressive, c: colors.aggressive }
    ];
    ctx.textBaseline = 'middle';
    ctx.font = Math.round(R(14)) + 'px sans-serif';
    var lgY = y0 + chartH + R(58);
    var lgStep = R(140);
    var lgStartX = pad;
    legends.forEach(function (l, i) {
      var lx = lgStartX + i * lgStep;
      ctx.fillStyle = l.c;
      ctx.fillRect(lx, lgY, R(14), R(12));
      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'left';
      ctx.fillText(l.label, lx + R(20), lgY + R(6));
    });

    return y0 + chartH + R(80);
  },

  // hex 转 rgb 字符串
  hexToRgb: function (hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var r = parseInt(h.substr(0, 2), 16);
    var g = parseInt(h.substr(2, 2), 16);
    var b = parseInt(h.substr(4, 2), 16);
    return r + ',' + g + ',' + b;
  },

  // 位置表现热力图（9 个横向色块条）
  drawHeatmapSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_position_heatmap);

    var labelW = R(60);
    var barX = pad + labelW + R(8);
    var barW = R(750 - 48) - labelW - R(8);
    var rowH = R(32);
    var rows = report.positionHeat;

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var ry = y0 + i * rowH;

      // 位置名
      ctx.fillStyle = '#cbd5e1';
      ctx.font = Math.round(R(18)) + 'px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.name, pad, ry + rowH / 2);

      // 背景条
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(barX, ry + R(2), barW, rowH - R(4));

      // 填充：颜色根据 accuracy（红→黄→绿）+ 长度
      var acc = r.accuracy;
      var fillW = barW * acc;
      var color = this.heatColor(acc);
      ctx.fillStyle = color;
      ctx.fillRect(barX, ry + R(2), fillW, rowH - R(4));

      // 数值文本（白色 + 深色描边，深绿/深红填充条上也清晰可读）
      ctx.font = 'bold ' + Math.round(R(16)) + 'px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      if (r.count > 0) {
        var pct = Math.round(acc * 100) + '%';
        ctx.lineWidth = R(2.5);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(12,23,18,0.9)';
        ctx.strokeText(pct, barX + barW - R(6), ry + rowH / 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(pct, barX + barW - R(6), ry + rowH / 2);
      } else {
        ctx.fillStyle = '#64748b';
        ctx.textAlign = 'right';
        ctx.fillText('—', barX + barW - R(6), ry + rowH / 2);
      }
    }

    return y0 + rows.length * rowH + R(14);
  },

  // 热力图颜色（0=红 0.5=黄 1=绿）
  heatColor: function (t) {
    if (t <= 0) return 'rgba(239,68,68,0.25)';
    if (t >= 1) return 'rgba(16,185,129,0.85)';
    var r, g, b;
    if (t < 0.5) {
      // 红 → 黄
      var k = t / 0.5;
      r = 239; g = Math.round(68 + (184 - 68) * k); b = 68;
    } else {
      // 黄 → 绿
      var k2 = (t - 0.5) / 0.5;
      r = Math.round(239 - (239 - 16) * k2); g = Math.round(184 + (185 - 184) * k2); b = Math.round(68 + (129 - 68) * k2);
    }
    var alpha = 0.45 + t * 0.45;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha.toFixed(2) + ')';
  },

  // 行动分布环形图
  drawActionSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_action_distribution);

    var chartH = R(220);
    var cx = R(200);
    var cy = y0 + chartH / 2;
    var outerR = R(80);
    var innerR = R(48);

    var data = report.actionData.filter(function (a) { return a.count > 0; });
    if (data.length === 0) {
      ctx.fillStyle = 'rgba(148,163,184,0.6)';
      ctx.font = Math.round(R(18)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('—', cx, cy);
    } else {
      var start = -Math.PI / 2;
      for (var i = 0; i < data.length; i++) {
        var a = data[i];
        var span = Math.PI * 2 * a.percent;
        var end = start + span;
        ctx.beginPath();
        ctx.arc(cx, cy, outerR, start, end);
        ctx.arc(cx, cy, innerR, end, start, true);
        ctx.closePath();
        ctx.fillStyle = a.color;
        ctx.fill();
        start = end;
      }
      // 中央文字
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold ' + Math.round(R(24)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(report.totalActions), cx, cy - R(10));
      ctx.fillStyle = '#94a3b8';
      ctx.font = Math.round(R(16)) + 'px sans-serif';
      ctx.fillText(T.report_handed_count, cx, cy + R(24));
    }

    // 右侧图例
    var lgX = R(310);
    var lgY = y0 + R(20);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    var lineH = R(28);
    data.forEach(function (a, idx) {
      var ly = lgY + idx * lineH;
      ctx.fillStyle = a.color;
      ctx.fillRect(lgX, ly - R(6), R(16), R(12));
      ctx.fillStyle = '#cbd5e1';
      ctx.font = Math.round(R(18)) + 'px sans-serif';
      ctx.fillText(a.label, lgX + R(24), ly);
      ctx.fillStyle = '#d9b85c';
      ctx.font = 'bold ' + Math.round(R(18)) + 'px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(Math.round(a.percent * 100) + '%', R(750 - 24), ly);
      ctx.textAlign = 'left';
    });

    return y0 + chartH + R(34);
  },

  // 通用列表区块（优势 / 弱项）
  drawListSection: function (ctx, R, y0, report, T, key, title, color) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), title);
    var items = report[key];
    var n = Math.max(2, items.length);
    var rowH = R(36);
    for (var i = 0; i < n; i++) {
      var ry = y0 + i * rowH;
      var it = items[i];
      // 序号圆点
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(pad + R(6), ry + rowH / 2, R(5), 0, Math.PI * 2);
      ctx.fill();
      // 文本
      ctx.fillStyle = '#cbd5e1';
      ctx.font = Math.round(R(20)) + 'px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      var label = it ? it.name : '—';
      var value = it ? ' (' + it.value + ')' : '';
      var fullText = label + value;
      var maxTextW = R(500) - R(44);
      fullText = this.clipText(ctx, fullText, maxTextW);
      ctx.fillText(fullText, pad + R(20), ry + rowH / 2);
      // 右侧进度条
      if (it) {
        var barX = R(500);
        var barW = R(750 - 24 - 500);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(barX, ry + rowH / 2 - R(3), barW, R(6));
        ctx.fillStyle = color;
        ctx.fillRect(barX, ry + rowH / 2 - R(3), barW * (it.value / 100), R(6));
      }
    }
    return y0 + n * rowH + R(10);
  },

  // 重点强化建议
  drawFocusSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_focus);
    var items = report.recommendations;
    var n = Math.max(2, items.length);
    var rowH = R(44);
    for (var i = 0; i < n; i++) {
      var ry = y0 + i * rowH;
      var text = items[i] || '—';
      // 卡片背景
      ctx.fillStyle = 'rgba(217,184,92,0.06)';
      ctx.fillRect(pad, ry + R(2), R(750 - 48), rowH - R(6));
      ctx.strokeStyle = 'rgba(217,184,92,0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(pad, ry + R(2), R(750 - 48), rowH - R(6));
      // 序号
      ctx.fillStyle = '#d9b85c';
      ctx.font = 'bold ' + Math.round(R(20)) + 'px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1) + '.', pad + R(12), ry + rowH / 2);
      // 文本（截断）
      ctx.fillStyle = '#e2e8f0';
      ctx.font = Math.round(R(20)) + 'px sans-serif';
      var maxW = R(750 - 48 - 40);
      var txt = this.clipText(ctx, text, maxW);
      ctx.fillText(txt, pad + R(36), ry + rowH / 2);
    }
    return y0 + n * rowH + R(10);
  },

  // 注意事项
  drawAttentionSection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_attention);
    var items = report.attentions;
    var n = Math.max(2, items.length);
    var rowH = R(40);
    for (var i = 0; i < n; i++) {
      var ry = y0 + i * rowH;
      var text = items[i] || '—';
      // 警示图标
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold ' + Math.round(R(20)) + 'px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', pad + R(2), ry + rowH / 2);
      // 文本
      ctx.fillStyle = '#cbd5e1';
      ctx.font = Math.round(R(19)) + 'px sans-serif';
      var txt = this.clipText(ctx, text, R(750 - 48 - 20));
      ctx.fillText(txt, pad + R(20), ry + rowH / 2);
    }
    return y0 + n * rowH + R(10);
  },

  // 总结
  drawSummarySection: function (ctx, R, y0, report, T) {
    var pad = R(24);
    y0 = this.drawSectionTitle(ctx, R, pad, y0 + R(8), T.report_summary);
    var boxH = R(280);
    // 背景框
    ctx.fillStyle = 'rgba(217,184,92,0.06)';
    ctx.fillRect(pad, y0, R(750 - 48), boxH);
    ctx.strokeStyle = 'rgba(217,184,92,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad, y0, R(750 - 48), boxH);
    // 多行文本（限制最多 8 行，行高 28，保证总结文字完整显示不截断）
    ctx.fillStyle = '#e2e8f0';
    ctx.font = Math.round(R(20)) + 'px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    this.drawWrappedText(ctx, report.summary, pad + R(16), y0 + R(14), R(750 - 48 - 32), R(28), 8);
    return y0 + boxH + R(10);
  },

  // ============ 文本辅助 ============
  clipText: function (ctx, text, maxW) {
    if (!text) return '';
    if (ctx.measureText(text).width <= maxW) return text;
    var t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) {
      t = t.slice(0, -1);
    }
    return t + '…';
  },

  drawWrappedText: function (ctx, text, x, y, maxW, lineH, maxLines) {
    if (!text) return;
    var chars = text.split('');
    var line = '';
    var yy = y;
    var lineCount = 1;
    for (var i = 0; i < chars.length; i++) {
      var test = line + chars[i];
      if (ctx.measureText(test).width > maxW && line.length > 0) {
        if (maxLines && lineCount >= maxLines) {
          // 超过最大行数，截断加省略号
          while (line.length > 0 && ctx.measureText(line + '…').width > maxW) {
            line = line.slice(0, -1);
          }
          ctx.fillText(line + '…', x, yy);
          return;
        }
        ctx.fillText(line, x, yy);
        line = chars[i];
        yy += lineH;
        lineCount++;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, yy);
  },

  // ============ 导出图片 ============
  // 空态行动入口：直接进快速训练
  onGoTrain: function () {
    wx.navigateTo({ url: '/pages/practice/practice?mode=quick' });
  },

  onExport: function () {
    var self = this;
    if (this.data.exporting) return;
    this.setData({ exporting: true });

    wx.authorize({
      scope: 'scope.writePhotosAlbum',
      success: function () { self.doExport(); },
      fail: function () {
        // 引导用户到设置页开启权限
        wx.showModal({
          title: localization.getString('report_export'),
          content: '需要相册权限才能保存图片，请到设置中开启',
          confirmText: '去设置',
          success: function (r) {
            if (r.confirm) {
              wx.openSetting({
                success: function (s) {
                  if (s.authSetting && s.authSetting['scope.writePhotosAlbum']) {
                    self.doExport();
                  } else {
                    self.setData({ exporting: false });
                  }
                },
                fail: function () { self.setData({ exporting: false }); }
              });
            } else {
              self.setData({ exporting: false });
            }
          }
        });
      }
    });
  },

  doExport: function () {
    var self = this;
    var query = wx.createSelectorQuery();
    query.select('#reportCanvas').node().exec(function (res) {
      if (!res || !res[0] || !res[0].node) {
        self.setData({ exporting: false });
        wx.showToast({ title: localization.getString('report_export_fail'), icon: 'none' });
        return;
      }
      var canvas = res[0].node;
      var widthPx = self.data.canvasWidth;
      var heightPx = self.data.canvasHeight;
      var dpr = self.dpr;
      wx.canvasToTempFilePath({
        canvas: canvas,
        x: 0,
        y: 0,
        width: widthPx,
        height: heightPx,
        destWidth: Math.round(widthPx * dpr),
        destHeight: Math.round(heightPx * dpr),
        fileType: 'png',
        quality: 1,
        success: function (r) {
          wx.saveImageToPhotosAlbum({
            filePath: r.tempFilePath,
            success: function () {
              self.setData({ exporting: false });
              wx.showToast({ title: localization.getString('report_export_success'), icon: 'success' });
            },
            fail: function (err) {
              console.error('saveImageToPhotosAlbum failed', err);
              self.setData({ exporting: false });
              // 可能仍是权限问题，引导设置
              if (err && (err.errMsg || '').indexOf('auth') > -1) {
                wx.openSetting();
              } else {
                wx.showToast({ title: localization.getString('report_export_fail'), icon: 'none' });
              }
            }
          });
        },
        fail: function (err) {
          console.error('canvasToTempFilePath failed', err);
          self.setData({ exporting: false });
          wx.showToast({ title: localization.getString('report_export_fail'), icon: 'none' });
        }
      });
    });
  },

  // 分享
  onShareAppMessage: function () {
    return {
      title: localization.getString('share_title'),
      path: '/pages/home/home'
    };
  },
  onShareTimeline: function () {
    return { title: localization.getString('share_title') };
  }
});
