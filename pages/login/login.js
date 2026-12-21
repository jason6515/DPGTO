// login.js
// 登录 / 资料编辑页
// 头像策略：默认使用本地预置花色头像（零权限、零网络），微信头像为可选增强。

var localization = require('../../utils/localization');
var user = require('../../utils/user');
var points = require('../../utils/points');
var config = require('../../config');

var PRESETS = [
  { id: 'spade', src: '/assets/avatars/suit-spade.png' },
  { id: 'heart', src: '/assets/avatars/suit-heart.png' },
  { id: 'diamond', src: '/assets/avatars/suit-diamond.png' },
  { id: 'club', src: '/assets/avatars/suit-club.png' }
];

var RANDOM_NAMES = {
  'zh-CN': ['紧凶小王子', '河牌猎手', 'GTO学徒', '翻前工程师', '坚果收池人', '诈唬艺术家', '价值下注者', '短码战士'],
  'en-US': ['AggroPrince', 'RiverHunter', 'GTOApprentice', 'PreflopEngineer', 'NutsCollector', 'BluffArtist', 'ValueBettor', 'ShortStacker']
};

function presetIndexOf(url) {
  for (var i = 0; i < PRESETS.length; i++) {
    if (PRESETS[i].src === url) return i;
  }
  return -1;
}

Page({
  data: {
    nickName: '',
    nickLen: 0,
    avatarUrl: PRESETS[0].src,
    presetIndex: 0,
    customAvatar: false,
    isEdit: false,
    // 是否启用依赖隐私 scope 的微信资料能力（见 config.enableWechatProfile）
    enableWechatProfile: !!config.enableWechatProfile,
    agreed: false,
    canSubmit: false,
    loading: false,
    shake: false,
    presets: PRESETS,
    benefits: [],
    texts: {},
    sheet: { show: false, title: '', content: '' }
  },

  onLoad: function (options) {
    var isEdit = !!(options && options.edit === '1');
    var self = this;

    if (isEdit) {
      var info = user.getUser() || {};
      var url = info.avatarUrl || '';
      var idx = presetIndexOf(url);
      // 校验本地头像文件是否仍存在，失效则回落预置头像
      user.resolveAvatar(url, function (usable) {
        var finalIdx = presetIndexOf(usable);
        self.setData({
          isEdit: true,
          agreed: true,
          nickName: info.nickName || '',
          nickLen: (info.nickName || '').length,
          avatarUrl: usable,
          customAvatar: finalIdx < 0,
          presetIndex: finalIdx < 0 ? 0 : finalIdx
        });
        self.refreshSubmit();
      });
    }

    this.loadTexts();
    this.refreshSubmit();
  },

  onShow: function () {
    this.loadTexts();
  },

  loadTexts: function () {
    var L = localization.getString;
    this.setData({
      texts: {
        login: L('login'),
        login_title: L('login_title'),
        login_desc: L('login_desc'),
        login_placeholder_nickname: L('login_placeholder_nickname'),
        login_nickname_label: L('login_nickname_label'),
        login_random_name: L('login_random_name'),
        login_wechat_avatar: L('login_wechat_avatar'),
        login_wechat_avatar_fail: L('login_wechat_avatar_fail'),
        login_wechat_scope_title: L('login_wechat_scope_title'),
        login_wechat_scope_body: L('login_wechat_scope_body'),
        login_button: L('login_button'),
        login_save: L('login_save'),
        login_skip: L('login_skip'),
        login_need_nickname: L('login_need_nickname'),
        login_need_agree: L('login_need_agree'),
        login_success: L('login_success'),
        login_save_success: L('login_save_success'),
        login_edit_title: L('login_edit_title'),
        login_edit_desc: L('login_edit_desc'),
        login_agree_prefix: L('login_agree_prefix'),
        login_agree_and: L('login_agree_and'),
        login_terms: L('login_terms'),
        login_privacy: L('login_privacy'),
        login_got_it: L('login_got_it'),
        login_loading: L('login_loading')
      },
      benefits: [
        { id: 'points', icon: '★', title: L('login_benefit_points_title'), sub: L('login_benefit_points_sub') },
        { id: 'profile', icon: '♠', title: L('login_benefit_profile_title'), sub: L('login_benefit_profile_sub') },
        { id: 'report', icon: '◈', title: L('login_benefit_report_title'), sub: L('login_benefit_report_sub') }
      ]
    });
    wx.setNavigationBarTitle({
      title: this.data.isEdit ? L('login_edit_title') : L('login')
    });
  },

  refreshSubmit: function () {
    var name = (this.data.nickName || '').trim();
    this.setData({ canSubmit: name.length > 0 });
  },

  // ============ 头像 ============
  onPickPreset: function (e) {
    var idx = Number(e.currentTarget.dataset.index);
    if (isNaN(idx) || !PRESETS[idx]) return;
    this.setData({
      avatarUrl: PRESETS[idx].src,
      presetIndex: idx,
      customAvatar: false
    });
    wx.vibrateShort && wx.vibrateShort({ type: 'light' });
  },

  onChooseAvatar: function (e) {
    var self = this;
    var temp = e && e.detail && e.detail.avatarUrl;
    if (!temp) return;
    // 临时路径重启后会失效，落盘到用户目录
    user.persistAvatar(temp, function (saved) {
      self.setData({
        avatarUrl: saved || temp,
        customAvatar: true
      });
    });
  },

  // 平台明确回报错误时才降级（隐私 scope 未声明等真实失败场景）。
  // 注意：不能用「点击后 N 秒无回调」的 watchdog 来判断接口是否可用 ——
  // 用户在选择/裁剪头像时往往超过数秒，超时会被误判成「接口被拒」，
  // 导致隐私指引已通过却仍弹「微信头像暂不可用」。
  onWechatAvatarTap: function () {
    // 无操作：仅保留 tap 以兼容个别基础库需要用户手势前置触发
  },

  // 平台明确回报错误时（部分基础库会触发 binderror）
  onAvatarError: function (e) {
    console.warn('chooseAvatar failed:', e && e.detail);
    this.degradeWechatProfile();
  },

  degradeWechatProfile: function () {
    if (!this.data.enableWechatProfile) return;
    this.setData({ enableWechatProfile: false });
    wx.showModal({
      title: this.data.texts.login_wechat_scope_title,
      content: this.data.texts.login_wechat_scope_body,
      showCancel: false,
      confirmText: this.data.texts.login_got_it
    });
  },

  // ============ 昵称 ============
  onNicknameInput: function (e) {
    var val = (e && e.detail && e.detail.value) || '';
    this.setData({ nickName: val, nickLen: val.length });
    this.refreshSubmit();
  },

  onRandomName: function () {
    var lang = localization.getCurrentLanguage ? localization.getCurrentLanguage() : 'zh-CN';
    var list = RANDOM_NAMES[lang] || RANDOM_NAMES['zh-CN'];
    var cur = (this.data.nickName || '').trim();
    var pick = list[Math.floor(Math.random() * list.length)];
    if (list.length > 1 && pick === cur) {
      pick = list[(list.indexOf(pick) + 1) % list.length];
    }
    // 带序号，避免同名尴尬
    var n = Math.floor(Math.random() * 90) + 10;
    var name = pick + n;
    this.setData({ nickName: name, nickLen: name.length });
    this.refreshSubmit();
    wx.vibrateShort && wx.vibrateShort({ type: 'light' });
  },

  // ============ 协议 ============
  onToggleAgree: function () {
    this.setData({ agreed: !this.data.agreed });
  },

  showSheet: function (titleKey, bodyKey) {
    var L = localization.getString;
    this.setData({
      sheet: { show: true, title: L(titleKey), content: L(bodyKey) }
    });
  },

  onOpenTerms: function () {
    this.showSheet('login_terms_title', 'login_terms_body');
  },

  // 隐私政策：始终在页内弹层展示完整正文
  // 不用 wx.openPrivacyContract —— 它会跳到 mp.weixin.qq.com 的外部网页，用户会以为离开了小程序
  onOpenPrivacy: function () {
    this.showSheet('login_privacy_title', 'login_privacy_body');
  },

  onCloseSheet: function () {
    this.setData({ 'sheet.show': false });
  },

  noop: function () {},

  // ============ 提交 ============
  onLogin: function () {
    if (this.data.loading) return;
    var self = this;
    var texts = this.data.texts;
    var name = (this.data.nickName || '').trim();

    if (!name) {
      wx.showToast({ title: texts.login_need_nickname, icon: 'none' });
      this.shake();
      return;
    }
    if (!this.data.isEdit && !this.data.agreed) {
      wx.showToast({ title: texts.login_need_agree, icon: 'none' });
      this.shake();
      return;
    }

    this.setData({ loading: true });

    var submit = function (avatar) {
      user.saveUser({ nickName: name, avatarUrl: avatar });
      points.onLoginStateChanged();
      wx.showToast({
        title: self.data.isEdit ? texts.login_save_success : texts.login_success,
        icon: 'success'
      });
      setTimeout(function () {
        self.setData({ loading: false });
        self.goBack();
      }, 700);
    };

    // 自定义头像理论上已落盘，这里再兜一层，避免存进临时路径
    if (this.data.customAvatar) {
      user.persistAvatar(this.data.avatarUrl, function (saved) {
        submit(saved || user.DEFAULT_AVATAR);
      });
    } else {
      submit(this.data.avatarUrl || user.DEFAULT_AVATAR);
    }
  },

  shake: function () {
    var self = this;
    this.setData({ shake: true });
    setTimeout(function () { self.setData({ shake: false }); }, 420);
  },

  goBack: function () {
    var pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
    } else {
      wx.reLaunch({ url: '/pages/home/home' });
    }
  },

  onSkip: function () {
    this.goBack();
  },

  onShareAppMessage: function () {
    return { title: localization.getString('share_title'), path: '/pages/home/home' };
  },

  onShareTimeline: function () {
    return { title: localization.getString('share_title') };
  }
});
