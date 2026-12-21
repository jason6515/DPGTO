// components/ad-banner/ad-banner.js
// Banner 广告组件（流量主）
// 使用 wx.createBannerAd，广告位ID为空时不渲染，不影响其他功能
// 原生banner广告默认固定在屏幕底部居中显示（tab页自动位于tabBar上方）

Component({
  properties: {
    // 广告位ID（来自流量主后台）
    adUnitId: {
      type: String,
      value: ''
    }
  },

  data: {
    showAd: false,
    adHeight: 0
  },

  lifetimes: {
    attached: function () {
      this.initAd();
    },
    detached: function () {
      this.destroyAd();
    }
  },

  methods: {
    initAd: function () {
      var adUnitId = this.data.adUnitId;
      if (!adUnitId || typeof wx.createBannerAd !== 'function') return;

      var that = this;
      var bannerAd = wx.createBannerAd({
        adUnitId: adUnitId,
        adIntervals: 30
      });
      this.bannerAd = bannerAd;

      bannerAd.onLoad(function () {
        that.setData({ showAd: true });
      });
      bannerAd.onError(function () {
        that.setData({ showAd: false, adHeight: 0 });
      });
      bannerAd.onResize(function (res) {
        // 预留页面底部空间，避免遮挡内容
        var height = (res && res.height) ? res.height : 0;
        that.setData({ adHeight: height + 16 });
      });

      bannerAd.show().catch(function () {});
    },

    destroyAd: function () {
      if (this.bannerAd) {
        this.bannerAd.destroy();
        this.bannerAd = null;
      }
    }
  }
});
