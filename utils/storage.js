// storage.js
// 本地存储服务
// 管理练习历史、设置和统计数据

var HISTORY_KEY = 'practiceHistory';
var META_KEY = 'practiceMeta';
var SETTINGS_KEY = 'appSettings';
// 详情历史仅保留最近的手数用于「最近练习/错题/趋势」展示，防止本地存储无限膨胀，
// 累计练习数与最高连胜独立持久化（见 getMeta/saveMeta），训练次数不受此上限约束。
var HISTORY_RETAIN = 5000;

// 默认设置
var defaultSettings = {
  language: 'zh-CN',
  showEV: true,
  showHandStrength: true,
  soundEnabled: true,
  hapticEnabled: true,
  autoNext: false,
  difficulty: 'normal',
  practicePhase: 'mixed',
  stackDepth: '100'
};

// 序列化牌面为可存储的简单结构
function serializeCards(cards) {
  if (!cards || !Array.isArray(cards)) return [];
  return cards.map(function (c) {
    return {
      rank: c.rank ? c.rank.display : (c.rankDisplay || ''),
      suit: c.suit ? c.suit.symbol : (c.suitSymbol || ''),
      isRed: c.suit ? !!c.suit.isRed : !!(c.isRed || false)
    };
  });
}

// 获取练习元数据（累计练习次数 / 当前连胜 / 最高连胜）
function getMeta() {
  try {
    var m = wx.getStorageSync(META_KEY);
    if (!m || typeof m !== 'object') {
      // 首次迁移：从现有历史回填累计次数与连胜，保证存量用户数据不丢失
      var history = getPracticeHistory();
      var best = 0;
      var run = 0;
      for (var i = 0; i < history.length; i++) {
        if (history[i].isCorrect) {
          run++;
          if (run > best) best = run;
        } else {
          run = 0;
        }
      }
      m = { total: history.length, current: run, bestStreak: best };
      saveMeta(m);
      return m;
    }
    return m;
  } catch (e) {
    return { total: 0, current: 0, bestStreak: 0 };
  }
}

// 保存练习元数据
function saveMeta(meta) {
  try {
    wx.setStorageSync(META_KEY, meta);
  } catch (e) {
    console.error('Failed to save practice meta:', e);
  }
}

// 保存练习结果
function savePracticeResult(result) {
  // 必须在写入历史之前取 meta：
  // getMeta() 首次调用会从历史回填 total / 连胜；若先 unshift 再取，
  // 本次记录会被「回填」一次、随后又 +1 一次，导致累计次数多算 1。
  var meta = getMeta();
  var history = getPracticeHistory();
  var record = {
    id: Date.now(),
    timestamp: Date.now(),
    phase: result.phase,
    position: result.position,
    playerAction: result.playerAction,
    gtoAction: result.gtoAction,
    isCorrect: result.isCorrect,
    evLoss: result.evLoss || 0,
    score: result.score || 0,
    // 平衡度：练习页由 gtoEngine 算出后传入，统计页「平均平衡度」直接读这个字段。
    // 早期版本漏存，导致该指标恒为 0%；老记录没有此字段，统计页需按「有值才计入」处理。
    balanceScore: typeof result.balanceScore === 'number' ? result.balanceScore : null,
    handTier: result.handTier || null,
    potSize: result.potSize || 0,
    betToCall: result.betToCall || 0,
    facingBet: result.facingBet || false,
    playerHand: serializeCards(result.playerHand),
    communityCards: serializeCards(result.communityCards),
    actionLine: result.actionLine || [],
    raiseLevel: result.raiseLevel || 0
  };
  history.unshift(record);
  if (history.length > HISTORY_RETAIN) {
    history = history.slice(0, HISTORY_RETAIN);
  }
  try {
    wx.setStorageSync(HISTORY_KEY, history);
  } catch (e) {
    console.error('Failed to save practice result:', e);
  }

  // 累计总练习次数（无上限）并维护连胜
  meta.total = (meta.total || 0) + 1;
  if (result.isCorrect) {
    meta.current = (meta.current || 0) + 1;
    if (meta.current > (meta.bestStreak || 0)) {
      meta.bestStreak = meta.current;
    }
  } else {
    meta.current = 0;
  }
  saveMeta(meta);
  return record;
}

// 获取练习历史
function getPracticeHistory() {
  try {
    var history = wx.getStorageSync(HISTORY_KEY);
    if (!history || !Array.isArray(history)) {
      return [];
    }
    return history;
  } catch (e) {
    console.error('Failed to get practice history:', e);
    return [];
  }
}

// 清除历史
function clearHistory() {
  try {
    wx.removeStorageSync(HISTORY_KEY);
    wx.removeStorageSync(META_KEY);
    return true;
  } catch (e) {
    console.error('Failed to clear history:', e);
    return false;
  }
}

// 获取统计信息
function getStatistics() {
  var meta = getMeta();
  var history = getPracticeHistory();
  if (history.length === 0) {
    return {
      totalPractice: meta.total || 0,
      currentStreak: meta.current || 0,
      bestStreak: meta.bestStreak || 0,
      accuracy: 0,
      averageScore: 0,
      averageEvLoss: 0,
      byPosition: {},
      byPhase: {},
      byAction: {},
      recentScores: []
    };
  }

  var totalCorrect = 0;
  var totalScore = 0;
  var totalEvLoss = 0;
  var byPosition = {};
  var byPhase = {};
  var byAction = {};
  var recentScores = [];

  for (var i = 0; i < history.length; i++) {
    var record = history[i];
    if (record.isCorrect) totalCorrect++;
    totalScore += record.score || 0;
    totalEvLoss += record.evLoss || 0;

    // 按位置统计
    var posKey = record.position || 'unknown';
    if (!byPosition[posKey]) {
      byPosition[posKey] = { total: 0, correct: 0, avgScore: 0, scoreSum: 0 };
    }
    byPosition[posKey].total++;
    if (record.isCorrect) byPosition[posKey].correct++;
    byPosition[posKey].scoreSum += record.score || 0;

    // 按阶段统计
    var phaseKey = record.phase || 'unknown';
    if (!byPhase[phaseKey]) {
      byPhase[phaseKey] = { total: 0, correct: 0, avgScore: 0, scoreSum: 0 };
    }
    byPhase[phaseKey].total++;
    if (record.isCorrect) byPhase[phaseKey].correct++;
    byPhase[phaseKey].scoreSum += record.score || 0;

    // 按行动统计
    var actionKey = record.playerAction || 'unknown';
    if (!byAction[actionKey]) {
      byAction[actionKey] = { total: 0, correct: 0 };
    }
    byAction[actionKey].total++;
    if (record.isCorrect) byAction[actionKey].correct++;

    // 最近得分（取最近20条）
    if (i < 20) {
      recentScores.push(record.score || 0);
    }
  }

  // 计算平均值
  for (var pos in byPosition) {
    byPosition[pos].avgScore = byPosition[pos].total > 0 ? byPosition[pos].scoreSum / byPosition[pos].total : 0;
    byPosition[pos].accuracy = byPosition[pos].total > 0 ? byPosition[pos].correct / byPosition[pos].total : 0;
  }
  for (var ph in byPhase) {
    byPhase[ph].avgScore = byPhase[ph].total > 0 ? byPhase[ph].scoreSum / byPhase[ph].total : 0;
    byPhase[ph].accuracy = byPhase[ph].total > 0 ? byPhase[ph].correct / byPhase[ph].total : 0;
  }

  return {
    totalPractice: meta.total || 0,
    currentStreak: meta.current || 0,
    bestStreak: meta.bestStreak || 0,
    accuracy: totalCorrect / history.length,
    averageScore: totalScore / history.length,
    averageEvLoss: totalEvLoss / history.length,
    byPosition: byPosition,
    byPhase: byPhase,
    byAction: byAction,
    recentScores: recentScores
  };
}

// 获取设置
function getSettings() {
  try {
    var settings = wx.getStorageSync(SETTINGS_KEY);
    if (!settings) {
      return JSON.parse(JSON.stringify(defaultSettings));
    }
    // 合并默认设置，确保所有字段都存在
    var merged = JSON.parse(JSON.stringify(defaultSettings));
    for (var key in settings) {
      merged[key] = settings[key];
    }
    return merged;
  } catch (e) {
    console.error('Failed to get settings:', e);
    return JSON.parse(JSON.stringify(defaultSettings));
  }
}

// 保存设置
function saveSettings(settings) {
  try {
    var current = getSettings();
    for (var key in settings) {
      current[key] = settings[key];
    }
    wx.setStorageSync(SETTINGS_KEY, current);
    return true;
  } catch (e) {
    console.error('Failed to save settings:', e);
    return false;
  }
}

// 重置设置
function resetSettings() {
  try {
    wx.setStorageSync(SETTINGS_KEY, JSON.parse(JSON.stringify(defaultSettings)));
    return true;
  } catch (e) {
    console.error('Failed to reset settings:', e);
    return false;
  }
}

// 获取最近练习记录
function getRecentPractice(limit) {
  var history = getPracticeHistory();
  var n = limit || 10;
  if (history.length <= n) {
    return history;
  }
  return history.slice(0, n);
}

module.exports = {
  savePracticeResult: savePracticeResult,
  getPracticeHistory: getPracticeHistory,
  clearHistory: clearHistory,
  getStatistics: getStatistics,
  getMeta: getMeta,
  getSettings: getSettings,
  saveSettings: saveSettings,
  resetSettings: resetSettings,
  getRecentPractice: getRecentPractice,
  defaultSettings: defaultSettings
};
