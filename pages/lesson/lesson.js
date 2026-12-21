// lesson.js
// 课程详情页面
// 渲染curriculum中的结构化课程内容块

var localization = require('../../utils/localization');
var curriculum = require('../../utils/curriculum');
var learnProgress = require('../../utils/learnProgress');
var config = require('../../config');

// 花色符号与颜色映射
var SUIT_MAP = {
  s: { symbol: '♠', red: false },
  h: { symbol: '♥', red: true },
  d: { symbol: '♦', red: true },
  c: { symbol: '♣', red: false }
};

// 点数显示映射
var RANK_MAP = {
  '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7',
  '8': '8', '9': '9', 'T': '10', 'J': 'J', 'Q': 'Q', 'K': 'K', 'A': 'A'
};

// 牌型表数据（10种，从高到低）
var RANK_TABLE_ROWS = [
  { key: 'hand_rank_royal_flush', zh: 'A♠ K♠ Q♠ J♠ T♠ 同花色，不可战胜的最强牌', en: 'A♠ K♠ Q♠ J♠ T♠ of the same suit, the unbeatable hand' },
  { key: 'hand_rank_straight_flush', zh: '任意5张连续同花色，如 9♥ 8♥ 7♥ 6♥ 5♥', en: 'Any 5 consecutive suited cards, e.g. 9♥ 8♥ 7♥ 6♥ 5♥' },
  { key: 'hand_rank_four_of_a_kind', zh: '四张相同点数，如 A A A A + K', en: 'Four cards of the same rank, e.g. A A A A + K' },
  { key: 'hand_rank_full_house', zh: '三条 + 一对，如 A A A + K K', en: 'Three of a kind + a pair, e.g. A A A + K K' },
  { key: 'hand_rank_flush', zh: '5张同花色（不连续），如 A♠ K♠ 8♠ 4♠ 2♠', en: '5 suited cards (not consecutive), e.g. A♠ K♠ 8♠ 4♠ 2♠' },
  { key: 'hand_rank_straight', zh: '5张连续点数（不同花色），如 9 8 7 6 5', en: '5 consecutive ranks (mixed suits), e.g. 9 8 7 6 5' },
  { key: 'hand_rank_three_of_a_kind', zh: '三张相同点数，如 8 8 8 + A + K', en: 'Three cards of the same rank, e.g. 8 8 8 + A + K' },
  { key: 'hand_rank_two_pair', zh: '两个对子，如 A A + 7 7 + K', en: 'Two pairs, e.g. A A + 7 7 + K' },
  { key: 'hand_rank_one_pair', zh: '一对，如 Q Q + A + 8 + 3', en: 'One pair, e.g. Q Q + A + 8 + 3' },
  { key: 'hand_rank_high_card', zh: '无组合，比较最大单张，如 A K 9 5 2', en: 'No combination, compare the highest card, e.g. A K 9 5 2' }
];

// 行动表数据
var ACTION_TABLE_ROWS = [
  { key: 'fold', zh: '弃牌当前手牌，失去本手牌已下注的筹码，退出本手牌', en: 'Fold the hand, losing your invested chips, exiting the hand' },
  { key: 'check', zh: '不下注，将行动权交给下一位（仅当无人下注时可选）', en: 'Bet nothing, passing the action (only available when no one has bet)' },
  { key: 'call', zh: '匹配对手的下注，继续参与本手牌', en: 'Match the opponent\'s bet to stay in the hand' },
  { key: 'raise', zh: '在对手下注的基础上增加更多筹码，施压或提取价值', en: 'Increase the bet beyond the opponent\'s, applying pressure or extracting value' },
  { key: 'all_in', zh: '下注全部剩余筹码，通常是短筹码或极限施压的选择', en: 'Bet all remaining chips, usually a short-stack or maximum pressure move' }
];

// 位置表数据
var POSITION_TABLE_ROWS = [
  { key: 'utg', zh: '翻牌前最先行动，信息最少，只能玩强牌', en: 'First to act preflop, least information, play only strong hands' },
  { key: 'mp', zh: '中位，介于前位与后位之间，中等范围', en: 'Middle position, between early and late, medium range' },
  { key: 'co', zh: '关煞位，接近庄家，可玩范围较宽', en: 'Cutoff, close to the button, wider playable range' },
  { key: 'btn', zh: '庄家位，翻牌后最后行动，最有优势的位置', en: 'Button, acts last postflop, the most advantageous seat' },
  { key: 'sb', zh: '小盲，翻牌前需下注半个大盲，翻牌后最先行动', en: 'Small blind, posts half a big blind, acts first postflop' },
  { key: 'bb', zh: '大盲，翻牌前最后行动，防守范围最宽', en: 'Big blind, acts last preflop, widest defending range' }
];

// 手牌强度分级数据
var TIER_TABLE_ROWS = [
  { key: 'tier_premium', example: 'AA KK QQ AKs', zh: '无条件加注/全下，顶级价值', en: 'Always raise/shove, premium value' },
  { key: 'tier_strong', example: 'JJ TT AQs KQs', zh: '标准加注，中位以上位置均可', en: 'Standard raise, fine from middle position or later' },
  { key: 'tier_good', example: '99 88 AJs KQo', zh: '视位置加注或跟注', en: 'Raise or call depending on position' },
  { key: 'tier_playable', example: '77 66 A5s 98s', zh: '后位可玩，投机为主', en: 'Playable in late position, speculative value' },
  { key: 'tier_marginal', example: '44 33 KJo QTs', zh: '谨慎，位置好才玩', en: 'Play cautiously, only with good position' },
  { key: 'tier_trash', example: '72o 83o', zh: '直接弃牌', en: 'Just fold' }
];

Page({
  data: {
    adUnitId: config.bannerAdUnitId || '',
    lessonTitle: '',
    levelTitle: '',
    lessonIcon: '',
    blocks: [],
    texts: {},
    hasPrev: false,
    hasNext: false,
    prevInfo: null,
    nextInfo: null,
    lessonIndex: 0,
    totalInLevel: 0
  },

  onLoad: function (options) {
    var levelId = options.level || 'beginner';
    var lessonId = options.lesson || 'b1-cards';
    // 记账统一放在 loadLesson 里：上一课/下一课是在同一个页面实例内换内容，
    // 不会再次触发 onLoad。旧版只在 onLoad 记一次，导致「课内翻页不算已学」，
    // 必须退回学习中心再点进去才计数。
    this.loadLesson(levelId, lessonId);
  },

  // 页面栈被保留时语言可能已在别处切换。blocks 是按 zh/en 预渲染好写进 data 的
  // 字符串，只换 texts 不会跟着变，所以整课重建（内部已含文案与导航标题）。
  onShow: function () {
    if (this._lang === localization.getCurrentLanguage()) return;
    if (this._levelId && this._lessonId) {
      this.loadLesson(this._levelId, this._lessonId);
    }
  },

  loadLesson: function (levelId, lessonId) {
    var L = localization.getString;
    this._levelId = levelId;
    this._lessonId = lessonId;
    this._lang = localization.getCurrentLanguage();
    var level = curriculum.getLevel(levelId);
    if (!level) {
      wx.showToast({ title: 'Lesson not found', icon: 'none' });
      return;
    }
    var lesson = curriculum.getLesson(levelId, lessonId);
    if (!lesson) {
      wx.showToast({ title: 'Lesson not found', icon: 'none' });
      return;
    }

    // 任何进入路径都在这里记账：从学习中心点进来、课内「上一课 / 下一课」、
    // 以及跨层级跳到下一课。同一 lessonId 覆盖时间戳，重复进入不会重复计数。
    learnProgress.markVisited(levelId, lessonId);

    // 定位当前课在层级中的索引
    var index = -1;
    for (var i = 0; i < level.lessons.length; i++) {
      if (level.lessons[i].id === lessonId) {
        index = i;
        break;
      }
    }

    var blocks = this.buildBlocks(lesson.blocks);
    var hasPrev = index > 0;
    var hasNext = index < level.lessons.length - 1;
    var prevInfo = hasPrev ? { level: levelId, lesson: level.lessons[index - 1].id } : null;
    var nextInfo = hasNext ? { level: levelId, lesson: level.lessons[index + 1].id } : null;

    this.setData({
      lessonTitle: L(lesson.titleKey),
      levelTitle: L(level.titleKey),
      lessonIcon: lesson.icon,
      blocks: blocks,
      hasPrev: hasPrev,
      hasNext: hasNext,
      prevInfo: prevInfo,
      nextInfo: nextInfo,
      lessonIndex: index + 1,
      totalInLevel: level.lessons.length
    });

    this.loadTexts();

    wx.setNavigationBarTitle({
      title: L(lesson.titleKey)
    });
  },

  loadTexts: function () {
    var L = localization.getString;
    this.setData({
      texts: {
        lesson: L('lesson'),
        lesson_finish: L('lesson_finish'),
        lesson_next: L('lesson_next'),
        lesson_prev: L('lesson_prev'),
        lesson_back_to_learn: L('lesson_back_to_learn'),
        hand_rank_strength: L('hand_rank_strength'),
        hand_rank_example: L('hand_rank_example'),
        action_name: L('action_name'),
        action_desc: L('action_desc'),
        position_name: L('position_name'),
        position_desc: L('position_desc'),
        tier_name: L('tier_name'),
        tier_example: L('tier_example'),
        tier_play: L('tier_play')
      }
    });
  },

  // 构建渲染块（按当前语言）
  buildBlocks: function (blocks) {
    var isEn = localization.getCurrentLanguage() === 'en-US';
    var result = [];
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      var rendered = this.buildBlock(b, isEn);
      if (rendered) result.push(rendered);
    }
    return result;
  },

  buildBlock: function (b, isEn) {
    var L = localization.getString;

    switch (b.type) {
      case 'p':
        return { type: 'p', text: isEn ? b.en : b.zh };

      case 'list':
        return { type: 'list', items: isEn ? b.en : b.zh };

      case 'tip':
        return { type: 'tip', text: isEn ? b.en : b.zh };

      case 'cardRow':
        var cards = [];
        for (var i = 0; i < b.cards.length; i++) {
          cards.push(this.renderCard(b.cards[i]));
        }
        return { type: 'cardRow', cards: cards, caption: isEn ? b.en : b.zh };

      case 'rankTable':
        var rankRows = [];
        for (var r = 0; r < RANK_TABLE_ROWS.length; r++) {
          var row = RANK_TABLE_ROWS[r];
          rankRows.push({
            name: L(row.key),
            example: isEn ? row.en : row.zh
          });
        }
        return { type: 'rankTable', rows: rankRows };

      case 'actionTable':
        var actionRows = [];
        for (var a = 0; a < ACTION_TABLE_ROWS.length; a++) {
          var ar = ACTION_TABLE_ROWS[a];
          actionRows.push({
            name: L(ar.key),
            desc: isEn ? ar.en : ar.zh
          });
        }
        return { type: 'actionTable', rows: actionRows };

      case 'positionTable':
        var posRows = [];
        for (var p = 0; p < POSITION_TABLE_ROWS.length; p++) {
          var pr = POSITION_TABLE_ROWS[p];
          posRows.push({
            name: L(pr.key),
            desc: isEn ? pr.en : pr.zh
          });
        }
        return { type: 'positionTable', rows: posRows };

      case 'tierTable':
        var tierRows = [];
        for (var t = 0; t < TIER_TABLE_ROWS.length; t++) {
          var tr = TIER_TABLE_ROWS[t];
          tierRows.push({
            name: L(tr.key),
            example: tr.example,
            play: isEn ? tr.en : tr.zh
          });
        }
        return { type: 'tierTable', rows: tierRows };

      default:
        return null;
    }
  },

  // 渲染单张扑克牌 {r:'A', s:'h'}
  // 点数与花色拆成两行渲染：「10」是两位数，挤进单行时会在 36px 宽的牌面上
  // 和花色叠在一起（单行版实测两者只剩 ~1px 间距）。上下两行也是真牌的标准画法。
  renderCard: function (card) {
    var suit = SUIT_MAP[card.s] || SUIT_MAP.s;
    return {
      rank: RANK_MAP[card.r] || card.r,
      suit: suit.symbol,
      display: (RANK_MAP[card.r] || card.r) + suit.symbol,
      cardClass: suit.red ? 'card-red' : 'card-black'
    };
  },

  // 上一课
  onPrev: function () {
    if (!this.data.prevInfo) return;
    this.loadLesson(this.data.prevInfo.level, this.data.prevInfo.lesson);
    wx.pageScrollTo({ scrollTop: 0, duration: 200 });
  },

  // 下一课
  onNext: function () {
    if (!this.data.nextInfo) return;
    this.loadLesson(this.data.nextInfo.level, this.data.nextInfo.lesson);
    wx.pageScrollTo({ scrollTop: 0, duration: 200 });
  },

  // 返回学习中心
  onBackToLearn: function () {
    wx.navigateBack();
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
