// rewardedAd.js
// 激励视频广告统一封装
//
// 能力：
// 1. 全局单例：同一 adUnitId 只创建一次广告实例（微信侧同一广告位也只会返回同一实例）
// 2. Promise 化：show() 返回 Promise<{ isEnded, mocked }>，页面只管“看完没看完”
// 3. 失败重试：show 失败自动 load 后再 show 一次
// 4. 开发兜底：开发者工具常无法加载广告，develop 环境下可模拟观看成功（仅开发版，正式版不会触发）
//
// 用法：
//   var rewardedAd = require('../../utils/rewardedAd');
//   rewardedAd.show(config.rewardedVideoAdUnitId).then(function (res) {
//     if (!res.isEnded) return; // 用户中途关闭，不发奖励
//     // 发放奖励
//   }).catch(function () {
//     // 广告加载失败
//   });

var config = require('../config');

// adUnitId -> { ad, loaded, closeCbs, errorCbs, busy }
var registry = {};

function isSupported() {
  return typeof wx !== 'undefined' && typeof wx.createRewardedVideoAd === 'function';
}

// 运行环境：develop（开发版）/ trial（体验版）/ release（正式版）
function getEnvVersion() {
  try {
    var info = wx.getAccountInfoSync();
    return (info && info.miniProgram && info.miniProgram.envVersion) || 'develop';
  } catch (e) {
    return 'develop';
  }
}

function isDev() {
  return getEnvVersion() === 'develop';
}

function dispatch(cbs, payload) {
  var list = cbs || [];
  for (var i = 0; i < list.length; i++) {
    try { list[i](payload); } catch (e) { console.error('rewardedAd callback error:', e); }
  }
}

function getRecord(adUnitId) {
  var rec = registry[adUnitId];
  if (rec) return rec;

  rec = { ad: null, loaded: false, closeCbs: [], errorCbs: [], busy: false };
  registry[adUnitId] = rec;

  if (!isSupported()) return rec;

  try {
    var ad = wx.createRewardedVideoAd({ adUnitId: adUnitId });

    if (typeof ad.onLoad === 'function') {
      ad.onLoad(function () { rec.loaded = true; });
    }
    // 广告加载失败：把错误抛给当前等待的 show 调用
    ad.onError(function (err) {
      rec.loaded = false;
      rec.busy = false;
      console.error('rewardedAd onError:', err);
      var cbs = rec.errorCbs.slice();
      rec.errorCbs = [];
      rec.closeCbs = [];
      dispatch(cbs, err);
    });
    // 用户关闭广告：isEnded=true 表示完整看完，可发奖励
    ad.onClose(function (res) {
      rec.busy = false;
      var ended = !!(res && res.isEnded);
      var cbs = rec.closeCbs.slice();
      rec.closeCbs = [];
      rec.errorCbs = [];
      dispatch(cbs, ended);
    });

    rec.ad = ad;
  } catch (e) {
    console.error('createRewardedVideoAd failed:', e);
    rec.ad = null;
  }
  return rec;
}

// 开发版兜底：广告加载失败时询问是否模拟观看成功
function fallbackIfDev(err, resolve, reject) {
  var allow = config && config.adDevFallback !== false; // 默认开发版兜底开
  if (!isDev() || !allow) {
    reject(err || { errMsg: 'ad_load_fail' });
    return;
  }
  var code = (err && (err.errCode || err.errMsg)) || '';
  wx.showModal({
    title: '广告加载失败',
    content: '开发者工具中常无法加载广告' + (code ? '（' + code + '）' : '') + '。是否模拟“看完广告”以便继续调试？正式版不会出现该提示。',
    confirmText: '模拟成功',
    cancelText: '取消',
    success: function (res) {
      if (res.confirm) {
        resolve({ isEnded: true, mocked: true });
      } else {
        reject(err || { errMsg: 'ad_load_fail' });
      }
    },
    fail: function () {
      reject(err || { errMsg: 'ad_load_fail' });
    }
  });
}

function play(rec) {
  if (!rec.ad || rec.busy) return;
  rec.busy = true;
  rec.ad.show().catch(function () {
    // 未预加载成功时先 load 再 show（微信官方推荐的重试写法）
    return rec.ad.load().then(function () { return rec.ad.show(); });
  }).catch(function (err) {
    rec.busy = false;
    console.error('rewardedAd show failed:', err);
    var cbs = rec.errorCbs.slice();
    rec.errorCbs = [];
    rec.closeCbs = [];
    dispatch(cbs, err);
  });
}

/**
 * 展示激励视频广告
 * @param {string} adUnitId 广告位ID，缺省取 config.rewardedVideoAdUnitId
 * @returns {Promise<{isEnded: boolean, mocked?: boolean}>}
 */
function show(adUnitId) {
  var id = adUnitId || (config && config.rewardedVideoAdUnitId) || '';

  return new Promise(function (resolve, reject) {
    // 未配置广告位：只在开发版直接放行，避免正式版白送奖励
    if (!id || !isSupported()) {
      if (isDev()) {
        resolve({ isEnded: true, mocked: true });
      } else {
        reject({ errMsg: 'ad_unsupported' });
      }
      return;
    }

    var rec = getRecord(id);
    if (!rec.ad) {
      fallbackIfDev({ errMsg: 'ad_unavailable' }, resolve, reject);
      return;
    }
    if (rec.busy) {
      reject({ errMsg: 'ad_busy' });
      return;
    }

    rec.closeCbs.push(function (ended) { resolve({ isEnded: ended }); });
    rec.errorCbs.push(function (err) { fallbackIfDev(err, resolve, reject); });

    play(rec);
  });
}

module.exports = {
  show: show,
  isSupported: isSupported,
  getEnvVersion: getEnvVersion
};
