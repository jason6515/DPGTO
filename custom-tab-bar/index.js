// custom-tab-bar/index.js
// 自定义底部导航栏：大字加粗，中英文即时切换
//
// 微信会给【每个 tab 页各创建一个】tabBar 组件实例。切换语言时只刷新当前页
// 那一个实例，其余实例会停在旧语言；而 pageLifetimes.show 在部分基础库版本
// 并不触发，只靠「下次切到该页时再刷新」会漏。所以这里用两层保证：
//   1) attached 订阅 localization 的语言变化广播 —— 切换当下所有实例一起重建；
//   2) 各 tab 页 onShow 主动调 sync(index) —— 兜底，同时维护选中态。
// 两层都带语言守卫：语言没变就不重复 setData，不增加切页时的渲染负担。

var localization = require('../utils/localization');

Component({
  data: {
    selected: 0,
    list: []
  },
  lifetimes: {
    attached: function () {
      var self = this;
      this._listLang = '';
      // 用实例属性持有回调引用，detached 时才能按同一个引用退订。
      this._onLangChange = function () { self.loadList(true); };
      localization.onLanguageChange(this._onLangChange);
      this.loadList();
    },
    detached: function () {
      if (this._onLangChange) {
        localization.offLanguageChange(this._onLangChange);
        this._onLangChange = null;
      }
    }
  },
  pageLifetimes: {
    show: function () {
      this.sync(this.data.selected);
    }
  },
  methods: {
    buildList: function () {
      var L = localization.getString;
      return [
        { pagePath: '/pages/home/home', text: L('tab_home') },
        { pagePath: '/pages/learn/learn', text: L('tab_learn') },
        { pagePath: '/pages/stats/stats', text: L('tab_stats') },
        { pagePath: '/pages/tools/tools', text: L('tab_tools') },
        { pagePath: '/pages/settings/settings', text: L('my_center') }
      ];
    },
    // 只重建文案；selected 由各页 onShow 的 sync() 维护，避免这里用旧值覆盖。
    loadList: function (force) {
      var lang = localization.getCurrentLanguage();
      if (!force && this._listLang === lang && this.data.list && this.data.list.length) return;
      this._listLang = lang;
      this.setData({ list: this.buildList() });
    },
    // 各 tab 页 onShow 的统一入口：一次 setData 同时管选中态和语言。
    sync: function (index) {
      var patch = {};
      if (this.data.selected !== index) patch.selected = index;
      var lang = localization.getCurrentLanguage();
      if (this._listLang !== lang || !this.data.list || !this.data.list.length) {
        this._listLang = lang;
        patch.list = this.buildList();
      }
      var keys = Object.keys(patch);
      if (keys.length) this.setData(patch);
    },
    switchTab: function (e) {
      var index = e.currentTarget.dataset.index;
      wx.switchTab({
        url: this.data.list[index].pagePath
      });
    }
  }
});
