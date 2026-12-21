// learn.js
// 学习中心页面 - 八级课程体系
// 新手入门 / 进阶提高 / 专业GTO / 大师实战 / 顶尖专家 / 风格对抗 / 翻牌后艺术 / 资金与心态

var localization = require('../../utils/localization');
var curriculum = require('../../utils/curriculum');
var learnProgress = require('../../utils/learnProgress');
var config = require('../../config');

// 图解模块的几何/配色是不随语言变化的常量，只有 desc 需要按语言生成。
// 旧版把中文 desc 直接写死在 data 里，切到英文后这两块仍是中文。
var POSITION_DEFS = [
  { name: 'BTN', label: 'BTN', descKey: 'learn_pos_btn', cls: 'pos-btn', top: '88%', left: '50%' },
  { name: 'SB', label: 'SB', descKey: 'learn_pos_sb', cls: 'pos-sb', top: '70%', left: '14%' },
  { name: 'BB', label: 'BB', descKey: 'learn_pos_bb', cls: 'pos-bb', top: '30%', left: '10%' },
  { name: 'UTG', label: 'UTG', descKey: 'learn_pos_utg', cls: 'pos-utg', top: '4%', left: '26%' },
  { name: 'UTG1', label: 'UTG+1', descKey: 'learn_pos_utg1', cls: 'pos-utg', top: '0%', left: '50%' },
  { name: 'MP', label: 'MP', descKey: 'learn_pos_mp', cls: 'pos-mp', top: '4%', left: '74%' },
  { name: 'MP1', label: 'MP+1', descKey: 'learn_pos_mp1', cls: 'pos-mp', top: '30%', left: '90%' },
  { name: 'HJ', label: 'HJ', descKey: 'learn_pos_hj', cls: 'pos-hj', top: '70%', left: '86%' },
  { name: 'CO', label: 'CO', descKey: 'learn_pos_co', cls: 'pos-co', top: '92%', left: '74%' }
];
var BET_SCALE_DEFS = [
  { name: '1/3 Pot', ratio: 33, color: '#4ade80', descKey: 'learn_bet_33' },
  { name: '1/2 Pot', ratio: 50, color: '#a3e635', descKey: 'learn_bet_50' },
  { name: '2/3 Pot', ratio: 66, color: '#facc15', descKey: 'learn_bet_66' },
  { name: 'Pot', ratio: 100, color: '#fb923c', descKey: 'learn_bet_100' },
  { name: '2x Pot', ratio: 100, color: '#f87171', descKey: 'learn_bet_200', over: true }
];

Page({
  data: {
    levels: [],
    texts: {},
    totalLessons: 0,
    doneLessons: 0,
    // 手风琴：同一时间只展开一个课程组，默认全部收起
    expandedId: '',
    resume: null,
    adUnitId: config.bannerAdUnitId || '',
    // 图解模块：由 loadTexts() 按当前语言生成（见文件顶部 DEFS）
    tablePositions: [],
    betScales: [],
    // 范围矩阵示意（简化版 13x13，用 0-3 表示强度）
    rangeMatrix: null,
    rangeLabels: ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']
  },

  onLoad: function () {
    this.loadTexts();
    this.loadLevels();
    this.buildRangeMatrix();
  },

  onShow: function () {
    // 刷新文本与课程列表，支持语言切换后立即更新课程标题
    this.loadTextsIfChanged();
    this.loadLevels();
    // 顶部导航栏标题跟随语言切换
    wx.setNavigationBarTitle({ title: localization.getString('learn') });
    // 更新自定义导航栏选中态
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().sync(1);
    }
  },

  // 语言未变化时跳过 texts 重建
  loadTextsIfChanged: function () {
    var lang = localization.getCurrentLanguage();
    if (this._lang === lang && this.data.texts && this.data.texts.learn) return;
    this._lang = lang;
    this.loadTexts();
  },

  // 构建 13x13 起手牌范围矩阵（UTG 开牌示意）
  buildRangeMatrix: function () {
    // 强度等级：3=强开(深绿) 2=可开(黄) 1=边缘(橙) 0=弃(暗红)
    var ranks = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];
    var matrix = [];
    for (var r = 0; r < 13; r++) {
      var row = [];
      for (var c = 0; c < 13; c++) {
        var lvl = 0;
        if (r === c) {
          // 对角线：口袋对
          if (r <= 1) lvl = 3;            // AA KK
          else if (r <= 3) lvl = 2;        // QQ JJ
          else if (r <= 5) lvl = 1;        // TT 99
          else lvl = 0;                    // 88-22 边缘
        } else if (r < c) {
          // 上三角：同花（s）
          if (r === 0) {
            // A 开头
            if (c <= 4) lvl = 3;           // AKs-AJs
            else if (c <= 6) lvl = 2;      // ATs-A9s
            else if (c <= 8) lvl = 1;      // A8s-A7s
            else lvl = 0;
          } else if (r === 1) {
            // K 开头
            if (c <= 2) lvl = 3;           // KQs
            else if (c <= 4) lvl = 2;      // KJs-KTs
            else lvl = 0;
          } else if (r === 2) {
            if (c <= 3) lvl = 2;           // QJs QTs
            else lvl = 0;
          } else {
            lvl = 0;
          }
        } else {
          // 下三角：不同花（o）
          if (r === 1 && c === 0) lvl = 3;  // AKo
          else if (r === 2 && c === 0) lvl = 2; // AQo
          else if (r === 3 && c === 0) lvl = 1; // AJo
          else lvl = 0;
        }
        row.push({
          label: ranks[r] + ranks[c] + (r < c ? 's' : (r > c ? 'o' : '')),
          level: lvl
        });
      }
      matrix.push(row);
    }
    this.setData({ rangeMatrix: matrix });
  },

  loadTexts: function () {
    var L = localization.getString;
    // onLoad 已经建过一次，记下语言让随后的 onShow 守卫直接跳过
    this._lang = localization.getCurrentLanguage();
    this.setData({
      tablePositions: POSITION_DEFS.map(function (p) {
        return {
          name: p.name, label: p.label, desc: L(p.descKey),
          cls: p.cls, top: p.top, left: p.left
        };
      }),
      betScales: BET_SCALE_DEFS.map(function (b) {
        return {
          name: b.name, ratio: b.ratio, color: b.color,
          desc: L(b.descKey), over: !!b.over
        };
      }),
      texts: {
        learn: L('learn'),
        learn_subtitle: L('learn_subtitle'),
        learn_hint: L('learn_hint'),
        learn_lesson_list: L('learn_lesson_list'),
        learn_total_lessons: L('learn_total_lessons'),
        lesson: L('lesson'),
        badge_beginner: L('badge_beginner'),
        badge_intermediate: L('badge_intermediate'),
        badge_advanced: L('badge_advanced'),
        // 图解模块
        viz_section: L('viz_section'),
        viz_table_positions: L('viz_table_positions'),
        viz_table_positions_sub: L('viz_table_positions_sub'),
        viz_range_matrix: L('viz_range_matrix'),
        viz_range_matrix_sub: L('viz_range_matrix_sub'),
        viz_bet_scales: L('viz_bet_scales'),
        viz_bet_scales_sub: L('viz_bet_scales_sub'),
        viz_legend_strong: L('viz_legend_strong'),
        viz_legend_open: L('viz_legend_open'),
        viz_legend_edge: L('viz_legend_edge'),
        viz_legend_fold: L('viz_legend_fold'),
        viz_preflop_order: L('viz_preflop_order'),
        viz_postflop_order: L('viz_postflop_order')
      }
    });
  },

  loadLevels: function () {
    var L = localization.getString;
    var visited = learnProgress.getVisitedMap();
    var levels = [];
    var totalLessons = 0;
    var doneLessons = 0;
    var expandedId = this.data.expandedId || '';

    for (var i = 0; i < curriculum.curriculum.length; i++) {
      var lvl = curriculum.curriculum[i];
      var lessons = [];
      var doneCount = 0;
      for (var j = 0; j < lvl.lessons.length; j++) {
        var lesson = lvl.lessons[j];
        var done = !!visited[lesson.id];
        if (done) doneCount++;
        lessons.push({
          id: lesson.id,
          icon: lesson.icon,
          title: L(lesson.titleKey),
          duration: lesson.duration,
          done: done
        });
      }
      totalLessons += lessons.length;
      doneLessons += doneCount;

      var badgeKey = 'badge_' + lvl.level;
      var curKey = 'cur_' + lvl.level;
      var curSubKey = 'cur_' + lvl.level + '_sub';
      var descKey = 'learn_' + lvl.level + '_desc';

      levels.push({
        id: lvl.id,
        level: lvl.level,
        icon: lvl.icon,
        badge: L(badgeKey),
        title: L(curKey),
        subtitle: L(curSubKey),
        desc: L(descKey),
        lessonCount: lessons.length,
        doneCount: doneCount,
        allDone: lessons.length > 0 && doneCount === lessons.length,
        lessons: lessons,
        // 默认全部收起：只展开用户上次手动打开的那一组
        expanded: lvl.id === expandedId
      });
    }

    // 上次展开的组若已不存在则清除
    if (expandedId && !levels.some(function (l) { return l.id === expandedId; })) {
      expandedId = '';
    }

    this.setData({
      levels: levels,
      totalLessons: totalLessons,
      doneLessons: doneLessons,
      expandedId: expandedId,
      resume: this.buildResume(levels, visited, totalLessons, doneLessons)
    });
  },

  // 顶部「继续学习」卡片数据
  buildResume: function (levels, visited, totalLessons, doneLessons) {
    var L = localization.getString;
    var last = learnProgress.getLast();
    var target = null;

    // 1) 优先上次打开的课（若课程表已变更则忽略）
    if (last && last.lessonId) {
      for (var i = 0; i < levels.length && !target; i++) {
        for (var j = 0; j < levels[i].lessons.length; j++) {
          if (levels[i].lessons[j].id === last.lessonId) {
            target = {
              levelId: levels[i].id,
              levelTitle: levels[i].title,
              lessonId: levels[i].lessons[j].id,
              lessonTitle: levels[i].lessons[j].title
            };
            break;
          }
        }
      }
    }

    var allDone = totalLessons > 0 && doneLessons >= totalLessons;

    // 2) 没有记录：指向第一节未学的课；全学完则回到第一课复习
    if (!target) {
      for (var a = 0; a < levels.length && !target; a++) {
        for (var b = 0; b < levels[a].lessons.length; b++) {
          if (!visited[levels[a].lessons[b].id]) {
            target = {
              levelId: levels[a].id,
              levelTitle: levels[a].title,
              lessonId: levels[a].lessons[b].id,
              lessonTitle: levels[a].lessons[b].title
            };
            break;
          }
        }
      }
      // 全部学完，取第一课做复习入口
      if (!target && levels.length && levels[0].lessons.length) {
        target = {
          levelId: levels[0].id,
          levelTitle: levels[0].title,
          lessonId: levels[0].lessons[0].id,
          lessonTitle: levels[0].lessons[0].title
        };
      }
    }

    if (!target) return null;

    var kicker = last ? L('learn_kicker_resume') : L('learn_kicker_start');
    var cta = last ? L('learn_cta_resume') : L('learn_cta_start');
    if (allDone) {
      kicker = L('learn_all_done');
      cta = L('learn_cta_review');
    }

    return {
      kicker: kicker,
      cta: cta,
      title: target.lessonTitle,
      levelId: target.levelId,
      lessonId: target.lessonId,
      sub: L('learn_progress_fmt')
        .replace('{0}', target.levelTitle)
        .replace('{1}', doneLessons)
        .replace('{2}', totalLessons),
      percent: totalLessons ? Math.round(doneLessons / totalLessons * 100) : 0
    };
  },

  // 点击「继续学习」
  onResumeTap: function () {
    var r = this.data.resume;
    if (!r) return;
    wx.navigateTo({
      url: '/pages/lesson/lesson?level=' + r.levelId + '&lesson=' + r.lessonId
    });
  },

  // 展开/收起课程组（手风琴：展开一个即收起其它）
  onLevelTap: function (e) {
    var index = Number(e.currentTarget.dataset.index);
    var levels = this.data.levels;
    if (!levels[index]) return;
    var willOpen = !levels[index].expanded;
    for (var i = 0; i < levels.length; i++) {
      levels[i].expanded = (willOpen && i === index);
    }
    this.setData({
      levels: levels,
      expandedId: willOpen ? levels[index].id : ''
    });
  },

  // 进入课程详情
  onLessonTap: function (e) {
    var levelId = e.currentTarget.dataset.level;
    var lessonId = e.currentTarget.dataset.lesson;
    wx.navigateTo({
      url: '/pages/lesson/lesson?level=' + levelId + '&lesson=' + lessonId
    });
  },

  // 分享给好友
  onShareAppMessage: function () {
    return { title: localization.getString('share_title'), path: '/pages/home/home' };
  },

  // 分享到朋友圈
  onShareTimeline: function () {
    return { title: localization.getString('share_title') };
  }
});
