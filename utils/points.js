// points.js
// 积分系统 —— 签到 / 激励视频广告 / 消费
//
// 积分账本与用户登录态强绑定：
// - 未登录：余额返回 0，不允许签到、看广告领积分、消费
// - 已登录：按用户维度隔离存储（每个用户独立余额/历史/签到/广告计数）
// - 免费模块（练习、学习、统计查看、人机对战）无需登录即可使用
//
// 当前经济模型（2026-11 版）：
//   每日签到            +10 积分，每日 1 次
//   看激励视频广告      +10 积分/次，每日最多 2 次（即每日上限 20 积分）
//                       超出次数仍可观看广告，但不再发放积分（不限制观看）
//   专业分析报告        每次生成消耗 60 积分（余额够即可生成，无其他门槛）
//   人机对战重置        看 1 次广告重置 1 局，不限制次数（不计积分，由页面直接调广告）
//
// 说明：重置对局不再走积分，因此不依赖登录态，由 pages/match 直接调用 rewardedAd。

var user = require('./user');

// ============ 存储键前缀（每个用户独立） ============
var KEY_PREFIX = 'userpoints_';

// 注意：这里必须用稳定的 accountId（退出登录不变），
// 不能用 loginTime —— 否则每次重新登录都会换命名空间、重新发放初始积分。
function _storageKey(suffix) {
  var id = user.hasLoggedIn() ? user.getAccountId() : 'guest';
  return KEY_PREFIX + id + '_' + suffix;
}

function POINTS_KEY() { return _storageKey('balance'); }
function HISTORY_KEY() { return _storageKey('history'); }
function DAILY_KEY()  { return _storageKey('dailyDate'); }
function AD_KEY()     { return _storageKey('adDate'); }
function INIT_KEY()   { return _storageKey('inited'); }

// ============ 积分规则常量 ============
var CONSTANTS = {
  INITIAL_POINTS: 100,         // 新登录用户初始积分（可体验一次专业报告）
  DAILY_LOGIN_BONUS: 10,       // 每日签到赠送（保留旧字段名，兼容已有调用）
  AD_REWARD_POINTS: 10,        // 单次激励视频广告赠送
  AD_DAILY_LIMIT: 2,           // 每日可获积分的广告次数
  AD_DAILY_POINT_CAP: 20,      // 每日广告积分上限（= 10 × 2）
  REPORT_COST: 60,             // 每生成一次专业报告消耗（唯一条件：余额足够）
  ERROR_TRAIN_COST: 10,        // 错题精练消耗
  ADVANCED_COURSE_COST: 15     // 高级课程解锁消耗
};

// ============ 日期工具 ============
// 统一用 YYYY-M-D 本地日期做“每日”判定
function todayKey() {
  var d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

// 兼容历史数据（旧版本用 Date.toDateString() 写入）
function isSameDay(stored) {
  if (!stored) return false;
  return stored === todayKey() || stored === new Date().toDateString();
}

// ============ 核心：未登录 = 0 积分 ============
function getBalance() {
  if (!user.hasLoggedIn()) return 0;
  try {
    var v = wx.getStorageSync(POINTS_KEY());
    if (typeof v === 'number' && v >= 0) return v;
    return 0;
  } catch (e) {
    return 0;
  }
}

function setBalance(amount) {
  if (!user.hasLoggedIn()) return;
  try {
    wx.setStorageSync(POINTS_KEY(), Math.max(0, Math.floor(amount)));
  } catch (e) {
    console.error('setBalance failed:', e);
  }
}

// 登录后初始化积分：每个新登录用户给 100 积分
function initIfNeeded() {
  if (!user.hasLoggedIn()) return 0;
  try {
    var flag = wx.getStorageSync(INIT_KEY());
    if (flag !== 1) {
      setBalance(CONSTANTS.INITIAL_POINTS);
      wx.setStorageSync(INIT_KEY(), 1);
      addHistory('initial', CONSTANTS.INITIAL_POINTS, '新用户初始积分');
      return CONSTANTS.INITIAL_POINTS;
    }
  } catch (e) {}
  return getBalance();
}

// 登录状态变化时，刷新积分显示（切账号后调用）
function onLoginStateChanged() {
  return initIfNeeded();
}

// ============ 积分操作（需要已登录） ============
function addPoints(amount, reason, desc) {
  if (!user.hasLoggedIn()) return 0;
  var cur = getBalance();
  var newVal = cur + amount;
  setBalance(newVal);
  addHistory(reason || 'recharge', amount, desc || '', cur, newVal);
  return newVal;
}

function consumePoints(amount, reason, desc) {
  if (!user.hasLoggedIn()) return false;
  var cur = getBalance();
  if (cur < amount) return false;
  var newVal = cur - amount;
  setBalance(newVal);
  addHistory(reason || 'consume', -amount, desc || '', cur, newVal);
  return true;
}

function canAfford(amount) {
  if (!user.hasLoggedIn()) return false;
  return getBalance() >= amount;
}

// ============ 交易历史（需要已登录） ============
function getHistory() {
  if (!user.hasLoggedIn()) return [];
  try {
    var h = wx.getStorageSync(HISTORY_KEY());
    if (!h || !Array.isArray(h)) return [];
    return h;
  } catch (e) {
    return [];
  }
}

function addHistory(type, amount, desc, before, after) {
  if (!user.hasLoggedIn()) return;
  var h = getHistory();
  h.unshift({
    id: Date.now() + '_' + Math.random().toString(36).substr(2, 6),
    time: Date.now(),
    type: type,      // initial/recharge/daily/ad/consume/report/train/course
    amount: amount,
    desc: desc || '',
    before: before !== undefined ? before : 0,
    after: after !== undefined ? after : 0
  });
  if (h.length > 200) h = h.slice(0, 200);
  try {
    wx.setStorageSync(HISTORY_KEY(), h);
  } catch (e) {
    console.error('addHistory failed:', e);
  }
}

function clearHistory() {
  if (!user.hasLoggedIn()) return;
  try {
    wx.removeStorageSync(HISTORY_KEY());
  } catch (e) {}
}

// ============ 每日签到（+10，每日 1 次） ============
function isDailyClaimed() {
  if (!user.hasLoggedIn()) return false;
  try {
    return isSameDay(wx.getStorageSync(DAILY_KEY()));
  } catch (e) {
    return false;
  }
}

function claimDailyBonus() {
  if (!user.hasLoggedIn()) return { success: false, reason: 'need_login' };
  if (isDailyClaimed()) return { success: false, reason: 'already_claimed' };
  try { wx.setStorageSync(DAILY_KEY(), todayKey()); } catch (e) {}
  var newBal = addPoints(CONSTANTS.DAILY_LOGIN_BONUS, 'daily', '每日签到');
  return { success: true, amount: CONSTANTS.DAILY_LOGIN_BONUS, balance: newBal };
}

// ============ 激励视频广告积分（+10/次，每日 2 次，上限 20） ============
// 存储格式：YYYY-M-D|已领取次数
function readAdUsed() {
  try {
    var raw = wx.getStorageSync(AD_KEY()) || '';
    if (!raw) return 0;
    var parts = String(raw).split('|');
    if (!isSameDay(parts[0])) return 0;
    var used = parseInt(parts[1] || '0', 10);
    return isNaN(used) ? 0 : used;
  } catch (e) {
    return 0;
  }
}

function writeAdUsed(used) {
  try { wx.setStorageSync(AD_KEY(), todayKey() + '|' + used); } catch (e) {}
}

function getAdPointsState() {
  var used = user.hasLoggedIn() ? readAdUsed() : 0;
  var limit = CONSTANTS.AD_DAILY_LIMIT;
  var left = Math.max(0, limit - used);
  return {
    used: used,
    limit: limit,
    left: left,
    capReached: left <= 0,
    rewardPerAd: CONSTANTS.AD_REWARD_POINTS,
    earnedToday: used * CONSTANTS.AD_REWARD_POINTS,
    dailyCap: CONSTANTS.AD_DAILY_POINT_CAP
  };
}

// 广告看完后调用：达到每日上限时不再发积分，但返回 success:false + reason 便于页面提示
function rewardAdPoints() {
  if (!user.hasLoggedIn()) {
    return { success: false, reason: 'need_login', amount: 0, balance: 0, state: getAdPointsState() };
  }
  var state = getAdPointsState();
  if (state.capReached) {
    return { success: false, reason: 'cap_reached', amount: 0, balance: getBalance(), state: state };
  }
  var used = state.used + 1;
  writeAdUsed(used);
  var newBal = addPoints(CONSTANTS.AD_REWARD_POINTS, 'ad', '观看激励视频广告');
  return {
    success: true,
    amount: CONSTANTS.AD_REWARD_POINTS,
    balance: newBal,
    state: getAdPointsState()
  };
}

// ============ 专业报告（每次消耗 60，无其他门槛） ============
function checkReportAccess() {
  var cost = CONSTANTS.REPORT_COST;
  if (!user.hasLoggedIn()) {
    return { canGenerate: false, needLogin: true, balance: 0, cost: cost, shortfall: cost };
  }
  var bal = getBalance();
  return {
    canGenerate: bal >= cost,
    needLogin: false,
    balance: bal,
    cost: cost,
    shortfall: Math.max(0, cost - bal)
  };
}

function consumeReport() {
  var cost = CONSTANTS.REPORT_COST;
  if (!user.hasLoggedIn()) return { success: false, reason: 'need_login', cost: cost };
  var ok = consumePoints(cost, 'report', '生成专业分析报告');
  return { success: ok, cost: ok ? cost : 0, balance: getBalance(), reason: ok ? '' : 'insufficient' };
}

// ============ 错题精练消费（需要登录） ============
function consumeErrorTrain() {
  if (!user.hasLoggedIn()) return { success: false, reason: 'need_login' };
  var ok = consumePoints(CONSTANTS.ERROR_TRAIN_COST, 'train', '错题精练');
  return { success: ok, cost: ok ? CONSTANTS.ERROR_TRAIN_COST : 0, balance: getBalance() };
}

// ============ 充值套餐（虚拟支付暂未开启，保留配置） ============
var RECHARGE_PACKAGES = [
  { id: 'pkg_100', points: 100, price: 600,  label: '100积分', bonus: 0,  popular: false },
  { id: 'pkg_300', points: 300, price: 1500, label: '300积分', bonus: 30, popular: true  },
  { id: 'pkg_500', points: 500, price: 2400, label: '500积分', bonus: 80, popular: false },
  { id: 'pkg_1000',points: 1000,price: 4500, label: '1000积分',bonus: 200,popular: false }
];

module.exports = {
  CONSTANTS: CONSTANTS,
  getBalance: getBalance,
  initIfNeeded: initIfNeeded,
  onLoginStateChanged: onLoginStateChanged,
  addPoints: addPoints,
  consumePoints: consumePoints,
  canAfford: canAfford,
  getHistory: getHistory,
  clearHistory: clearHistory,
  isDailyClaimed: isDailyClaimed,
  claimDailyBonus: claimDailyBonus,
  getAdPointsState: getAdPointsState,
  rewardAdPoints: rewardAdPoints,
  checkReportAccess: checkReportAccess,
  consumeReport: consumeReport,
  consumeErrorTrain: consumeErrorTrain,
  RECHARGE_PACKAGES: RECHARGE_PACKAGES
};
