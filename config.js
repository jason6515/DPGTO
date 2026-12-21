// config.js
// 应用全局配置
//
// 广告（流量主）配置：
// - rewardedVideoAdUnitId：激励视频广告位，用于「看广告得积分」与「看广告重置对局」
// - bannerAdUnitId：底部横幅广告位（未配置则不展示）
// - adDevFallback：仅开发版(develop)生效。开发者工具常无法加载广告，
//   开启后加载失败会询问是否「模拟看完广告」，便于本地联调；正式版(release)永不生效
//
// 积分规则见 utils/points.js 的 CONSTANTS：
//   签到 +10/日（1 次）｜广告 +10/次（每日 2 次，上限 20）｜报告 需 100 解锁、每次扣 60
//
// 未来扩展：虚拟支付代币（需要云开发云函数，个人主体免费额度够用）
// - 开通虚拟支付后在 MP 后台填好 OfferID/AppKey/道具ID
// - 开通云开发（免费）拿 envId，部署 cloudfunctions/placeOrder 云函数
// - 把 virtualPayment.enabled 改为 true 并填入对应配置即可切换
// - 文档 https://developers.weixin.qq.com/miniprogram/dev/platform-capabilities/business-capabilities/virtual-payment/person.html
//
// 说明（2026-11）：前端原有的 utils/payment.js 已随「全域体检」一并移除 —— 它当时零引用，
// 而 virtualPayment.enabled 恒为 false，留着只是一份会过期、且容易和新接口对不上的死代码。
// 云函数 cloudfunctions/placeOrder 保持原样（已加入 packOptions.ignore，不打进主包）。
// 将来真正开通虚拟支付时，前端只需按 wx.requestVirtualPayment 的最新官方参数重写一次调用，
// 历史实现可参考 .workbuddy/backup/payment.js.bak。

module.exports = {
  // Banner 广告位ID（底部横幅）— 流量主开通后填入
  bannerAdUnitId: '',

  // 激励视频广告位ID — 看广告得积分 / 看广告重置人机对战
  rewardedVideoAdUnitId: 'adunit-671f3b3f0972316e',

  // 开发版广告加载失败兜底（仅 envVersion === 'develop' 生效，正式版务必保持 true 也不会触发）
  adDevFallback: true,

  // 微信头像 / 微信昵称快捷填充（open-type="chooseAvatar" 与 <input type="nickname">）
  // ⚠️ 这两个能力依赖 MP 后台《用户隐私保护指引》中声明「用户信息（微信昵称、头像）」。
  //    未声明时调用会报：api scope is not declared in the privacy agreement（errno 112），
  //    因此默认关闭 —— 关闭后登录页只渲染「预置花色头像 + 手动输入昵称」，零隐私接口、零报错。
  //    后台声明通过审核后，把这里改成 true 即可原地恢复微信头像按钮与昵称快捷填写。
  //    当前已开启：后台《隐私保护指引》补上「用户信息（微信昵称、头像）」后即可用；
  //    若尚未配置，用户点击头像时会自动降级为内置头像 + 手动昵称，不阻断登录。
  enableWechatProfile: true,

  // 练习页「看广告解锁完整解析」独立开关
  // 注意：与上面的积分广告位解耦，避免填了积分广告位后练习页解析被自动遮挡
  practiceAnalysisAd: {
    enabled: false,
    adUnitId: ''
  },

  // 虚拟支付配置（个人主体）— 以后扩展用，当前禁用
  virtualPayment: {
    enabled: false,            // 当前 false=禁用（走激励视频广告方案）
    offerId: '',               // 虚拟支付 → 基本配置 中的 OfferID
    appKey: '',                // 虚拟支付 → 基本配置 中的 现网AppKey
    productId: '',             // 道具管理 中的道具ID（积分道具）
    cloud: {
      envId: ''                // 云开发环境ID（用于部署 placeOrder 云函数）
    }
  }
};
