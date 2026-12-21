var localization = require('./utils/localization');
var points = require('./utils/points');
var config = require('./config');

App({
  onLaunch: function () {
    localization.initialize();
    // 首次启动初始化积分（新用户赠送 100 积分，未登录=0，不发放）
    points.initIfNeeded();

    // 云开发只在启用虚拟支付时才初始化。
    // wx.cloud.init 会拉起一整套原生 SDK（网络 / 存储 / 请求队列），而当前版本走
    // 激励视频方案、config.virtualPayment.enabled 为 false，没必要在冷启动路径上白付这笔开销。
    // 启用虚拟支付时把 enabled 改成 true 并填 envId，这里会自动接管。
    var vp = (config && config.virtualPayment) || null;
    if (!vp || !vp.enabled) return;
    var cloudEnvId = '';
    try {
      cloudEnvId = (vp.cloud && vp.cloud.envId) || '';
    } catch (e) {}
    try {
      if (wx.cloud && typeof wx.cloud.init === 'function') {
        // env 留空时默认使用当前云环境；若在开发者工具中未开通云开发，这里不会报错
        if (cloudEnvId) {
          wx.cloud.init({ env: cloudEnvId, traceUser: true });
        } else {
          wx.cloud.init({ traceUser: true });
        }
      }
    } catch (e) {
      // 未开通云开发忽略
    }
  },
  // 语言状态统一由 utils/localization 持有（含持久化）；各页面在 onShow
  // 自行比对 getCurrentLanguage() 决定是否重建本地化派生数据。
  // 这里不放全局标志位：多个 tab 页同时存活时，先显示的那个会把标志清掉，
  // 后面的页面就检测不到语言变化。
  globalData: {}
});
