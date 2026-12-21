// curriculum.js
// 学习课程数据 - 三级课程体系
// 新手入门 / 进阶提高 / 专业GTO
// 所有课程内容为双语（zh/en），教学术语合规化

// 牌面渲染辅助：课程内容中的牌以 {r:'A', s:'h'} 表示
// 页面渲染时映射为扑克牌

var curriculum = [
  // ============================================
  // 第一级：新手入门
  // ============================================
  {
    id: 'beginner',
    level: 'beginner',
    icon: '🌱',
    titleKey: 'cur_beginner',
    subtitleKey: 'cur_beginner_sub',
    lessons: [
      {
        id: 'b1-cards',
        icon: '🃏',
        titleKey: 'lesson_b1_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '德州扑克使用标准52张扑克牌，分为四种花色：黑桃、红心、方块、梅花。四种花色完全平等，不存在谁大谁小。', en: 'Texas Hold\'em uses a standard 52-card deck divided into four suits: Spades, Hearts, Diamonds, and Clubs. All suits are equal in rank - no suit beats another.' },
          { type: 'cardRow', cards: [{ r: 'A', s: 's' }, { r: 'K', s: 'h' }, { r: 'Q', s: 'd' }, { r: 'J', s: 'c' }, { r: 'T', s: 's' }], zh: '点数从高到低：A > K > Q > J > T > 9 > 8 > 7 > 6 > 5 > 4 > 3 > 2', en: 'Card ranks from high to low: A > K > Q > J > T > 9 > 8 > 7 > 6 > 5 > 4 > 3 > 2' },
          { type: 'p', zh: '点数由高到低排列：A（Ace）最大，K（King）、Q（Queen）、J（Jack）、T（代表10），然后 9 到 2。A 既可以当最大牌，也可以组成 A-2-3-4-5 的最小顺子。', en: 'Ranks from high to low: A (Ace) is highest, followed by K (King), Q (Queen), J (Jack), T (for 10), then 9 down to 2. The Ace can act as either the highest card or complete the lowest straight A-2-3-4-5.' },
          { type: 'tip', zh: '花色的符号记忆：♠ 黑桃、♥ 红心、♦ 方块、♣ 梅花。你的两张手牌可以是任意花色组合。', en: 'Suit symbols: ♠ Spades, ♥ Hearts, ♦ Diamonds, ♣ Clubs. Your two hole cards can be any suit combination.' },
          { type: 'list', zh: ['一副牌共52张，无大小王', '每位玩家获得2张底牌（只有自己能看到）', '公共牌从剩余牌堆发出，所有人可见', '每位玩家用2张底牌 + 5张公共牌中任意5张组成最佳牌型'], en: ['52 cards in total, no jokers', 'Each player gets 2 hole cards (only you see yours)', 'Community cards are dealt face-up for everyone', 'Each player makes the best 5-card hand from 2 hole cards + 5 community cards'] }
        ]
      },
      {
        id: 'b2-ranks',
        icon: '🏆',
        titleKey: 'lesson_b2_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '牌型大小是德州扑克的基础。从高到低共10种牌型，记住这个顺序是学习的第一步。', en: 'Hand rankings are the foundation of Texas Hold\'em. There are 10 hand types from highest to lowest. Memorizing this order is your first step.' },
          { type: 'rankTable' },
          { type: 'tip', zh: '当两家牌型相同时，比较点数决定胜负：先比最大的牌，再依次比较。例如 J-J 大于 7-7，A-K 大于 A-Q。', en: 'When two players have the same hand type, the higher card values win: compare the highest cards first, then down the line. For example, J-J beats 7-7, and A-K beats A-Q.' },
          { type: 'list', zh: ['皇家同花顺：A-K-Q-J-T 同花色，无法被超越', '同花顺：任意5张连续同花色（如 9-8-7-6-5 同花）', '四条：四张相同点数 + 一张踢脚牌', '葫芦：三条 + 一对', '同花：5张同花色（不必连续）', '顺子：5张连续点数（不必同花色）', '三条：三张相同点数', '两对：两个不同的对子', '一对：两张相同点数', '高牌：没有任何组合，比较最大单张'], en: ['Royal Flush: A-K-Q-J-T of the same suit, unbeatable', 'Straight Flush: any 5 consecutive cards of the same suit (e.g. 9-8-7-6-5 suited)', 'Four of a Kind: four cards of the same rank + one kicker', 'Full House: three of a kind + a pair', 'Flush: 5 cards of the same suit (not necessarily consecutive)', 'Straight: 5 consecutive ranks (not necessarily suited)', 'Three of a Kind: three cards of the same rank', 'Two Pair: two different pairs', 'One Pair: two cards of the same rank', 'High Card: no combination, compare the highest single card'] }
        ]
      },
      {
        id: 'b3-terms',
        icon: '📖',
        titleKey: 'lesson_b3_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '掌握基础术语才能看懂牌局。以下是最常用的核心词汇。', en: 'Mastering basic terms lets you follow any hand. Here are the most essential words.' },
          { type: 'list', zh: ['盲注：小盲与大盲，每手牌开始前强制下注，保证牌局有资源', '底池（Pot）：本手牌所有下注的累计单位', '行动轮：翻牌前（Preflop）、翻牌（Flop）、转牌（Turn）、河牌（River）', '摊牌：最后一轮行动结束后比牌', '单位（BB）：计算下注大小和筹码深度的基本单位'], en: ['Blinds: small blind and big blind, forced bets that start each hand', 'Pot: the total accumulated bets in the current hand', 'Betting rounds: Preflop, Flop, Turn, River', 'Showdown: comparing hands after the final round of action', 'Big Blind (BB): the basic unit for bet sizing and stack depth'] },
          { type: 'p', zh: '行动顺序：翻牌前由大盲左侧的玩家（枪口位）最先行动；翻牌后由小盲最先行动，依次顺时针，弃牌的玩家跳过。', en: 'Action order: preflop starts left of the big blind (UTG); postflop starts with the small blind, moving clockwise, skipping folded players.' },
          { type: 'tip', zh: '扑克中的"下注"是策略行为而非赌博行为。本应用只用于策略教学，所有单位均为虚拟计分单位。', en: 'In this teaching tool, bets are strategic moves, not gambling. All units are virtual scoring units for educational purposes only.' }
        ]
      },
      {
        id: 'b4-actions',
        icon: '🎯',
        titleKey: 'lesson_b4_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '每个行动轮，轮到你的回合时有四种基本选择。理解每个动作的意图是策略学习的起点。', en: 'On each betting round, you have four basic choices when it\'s your turn. Understanding each action\'s intent is the starting point of strategy.' },
          { type: 'actionTable' },
          { type: 'tip', zh: '新手最常见的错误：用边缘牌跟注太多。学会"该弃就弃"比学会"该加就加"更重要。', en: 'The most common beginner mistake: calling too often with marginal hands. Learning when to fold is more important than learning when to raise.' }
        ]
      },
      {
        id: 'b5-notation',
        icon: '✍️',
        titleKey: 'lesson_b5_title',
        duration: '6min',
        blocks: [
          { type: 'p', zh: '手牌表示法（Notation）是扑克世界的通用语言，看懂它是进阶的前提。', en: 'Hand notation is the universal language of the poker world. Reading it is a prerequisite for advancing.' },
          { type: 'list', zh: ['AA：两张A（口袋对子）', 'AKs：A 与 K，s 表示同花色（suited）', 'AKo：A 与 K，o 表示不同花色（offsuit）', 'TT：一对10', 'A2s：A 与 2 同花色', '76s：7 与 6 同花色（连张）'], en: ['AA: a pair of Aces (pocket pair)', 'AKs: Ace and King, s means suited', 'AKo: Ace and King, o means offsuit', 'TT: a pair of Tens', 'A2s: Ace and 2 suited', '76s: 7 and 6 suited (a connector)'] },
          { type: 'cardRow', cards: [{ r: 'A', s: 's' }, { r: 'A', s: 'h' }], zh: 'AA - 口袋对子 A', en: 'AA - pocket Aces' },
          { type: 'cardRow', cards: [{ r: 'A', s: 's' }, { r: 'K', s: 's' }], zh: 'AKs - 同花色的 A 与 K', en: 'AKs - Ace and King suited' },
          { type: 'tip', zh: 's 和 o 只用于表示两张非对子手牌是否同花色。同花手牌更有价值，因为它可以组成同花。', en: 'The s/o suffix only applies to non-pair hands. Suited hands are more valuable because they can make flushes.' }
        ]
      },
      {
        id: 'b6-positions',
        icon: '📍',
        titleKey: 'lesson_b6_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '位置（Position）是扑克中最重要的概念之一。位置决定了你在行动中的信息优势。', en: 'Position is one of the most important concepts in poker. It determines your information advantage in the action.' },
          { type: 'positionTable' },
          { type: 'p', zh: '越靠后的位置越有优势：你可以看到前面所有玩家的行动后再做决定，这被称为"位置优势"。', en: 'Later positions have an advantage: you can see how everyone before you acted before deciding. This is called positional advantage.' },
          { type: 'tip', zh: '经验法则：前位只玩强牌，后位可以玩更多边缘牌。位置越后，可玩手牌范围越宽。', en: 'Rule of thumb: play only strong hands in early position; you can play more marginal hands in late position. The later your position, the wider your range.' }
        ]
      }
    ]
  },

  // ============================================
  // 第二级：进阶提高
  // ============================================
  {
    id: 'intermediate',
    level: 'intermediate',
    icon: '📈',
    titleKey: 'cur_intermediate',
    subtitleKey: 'cur_intermediate_sub',
    lessons: [
      {
        id: 'i1-tiers',
        icon: '💪',
        titleKey: 'lesson_i1_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '手牌强度分级帮助你快速判断一手牌的相对强弱，从而决定是否参与。', en: 'Hand strength tiers help you quickly judge a hand\'s relative strength and decide whether to enter the pot.' },
          { type: 'tierTable' },
          { type: 'p', zh: '翻牌前的强度取决于：点数高低、是否对子、是否同花色、是否连张。', en: 'Preflop strength depends on: rank values, pairs, suitedness, and connectivity.' },
          { type: 'tip', zh: '对子越大越强；同花色比不同花色强；连张（如 9-8）在翻牌后有组成顺子的潜力。', en: 'Higher pairs are stronger; suited beats offsuit; connectors (like 9-8) have straight potential postflop.' }
        ]
      },
      {
        id: 'i2-texture',
        icon: '🧱',
        titleKey: 'lesson_i2_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '牌面结构（Board Texture）描述翻牌后公共牌的特点，它决定了谁能击中、谁应该继续行动。', en: 'Board texture describes the character of the community cards postflop, determining who can hit and who should continue.' },
          { type: 'list', zh: ['湿润牌面：如 9♠ 8♠ 7♠，大量听牌可能，需要更强的牌才能持续进攻', '干燥牌面：如 A♣ K♦ 5♥，听牌很少，顶对即可价值下注', '单花牌面：三张同花色，同花听牌威胁大', '对子牌面：公共牌出现对子，葫芦可能性上升', '连张牌面：连续点数，顺子听牌多'], en: ['Wet board: e.g. 9♠ 8♠ 7♠, many draws possible, need stronger hands to continue betting', 'Dry board: e.g. A♣ K♦ 5♥, few draws, top pair is strong enough to value bet', 'Monotone board: three cards of the same suit, flush draw threat is high', 'Paired board: a pair on the board, full house possibilities rise', 'Connected board: consecutive ranks, many straight draws'] },
          { type: 'tip', zh: '在湿润牌面用弱牌持续进攻等于送资源；在干燥牌面过牌则错过价值。读懂牌面是翻牌后的核心技能。', en: 'Betting weak hands on wet boards is burning resources; checking on dry boards misses value. Reading the board is the core postflop skill.' }
        ]
      },
      {
        id: 'i3-position',
        icon: '♟️',
        titleKey: 'lesson_i3_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '位置优势的本质是信息：后位玩家在每个决策点都拥有更多信息，这让后位可以用更宽的牌参与、更精准地控制底池。', en: 'Positional advantage is fundamentally about information: the player in position has more information at every decision point, allowing wider participation and more precise pot control.' },
          { type: 'list', zh: ['控制优势：后位可以选择过牌免费看牌，或下注施压', '价值优势：后位可以在河牌精准价值下注', '诈唬优势：后位可以用正确频率诈唬', '防守优势：后位可以跟注更多边缘牌'], en: ['Control: in position you can check for free cards or apply pressure', 'Value: you can extract precise value on the river in position', 'Bluffing: you can bluff with proper frequency in position', 'Defense: you can call more marginal hands in position'] },
          { type: 'tip', zh: '面对翻牌前加注时，后位跟注范围可以比前位宽约30%。', en: 'When facing a preflop raise, your calling range from late position can be roughly 30% wider than from early position.' }
        ]
      },
      {
        id: 'i4-draws',
        icon: '🧮',
        titleKey: 'lesson_i4_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '听牌（Draw）是指还差一张牌就能组成强牌的情况。补牌（Outs）是能让你完成听牌的剩余牌数量。', en: 'A draw is a hand one card away from becoming strong. Outs are the remaining cards that complete your draw.' },
          { type: 'list', zh: ['同花听牌：还差一张同花色即可成同花，9个补牌', '两端顺子听牌（OESD）：如 9-8 在 T-7-2 牌面，8个补牌', '卡顺听牌（Gutshot）：如 9-8 在 J-7-2 牌面，4个补牌', '组合听牌：如同花+顺子同时听，最多15个补牌'], en: ['Flush draw: one more suited card completes your flush, 9 outs', 'Open-ended straight draw (OESD): e.g. 9-8 on T-7-2, 8 outs', 'Gutshot: e.g. 9-8 on J-7-2, 4 outs', 'Combo draw: flush + straight draw together, up to 15 outs'] },
          { type: 'tip', zh: '快速心算：补牌数 × 2 ≈ 下一张牌击中概率（%）。9个补牌 ≈ 18% 的跟牌概率。', en: 'Quick math: outs × 2 ≈ your chance (%) of hitting on the next card. 9 outs ≈ 18% chance on the turn.' }
        ]
      },
      {
        id: 'i5-odds',
        icon: '⚖️',
        titleKey: 'lesson_i5_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '底池赔率（Pot Odds）是"跟注所需数量"与"当前底池"的比值，是判断跟注是否有利的核心工具。', en: 'Pot Odds is the ratio of "cost to call" versus "current pot size" - the core tool for deciding whether a call is profitable.' },
          { type: 'p', zh: '公式：底池赔率 = 需要跟注的量 ÷（当前底池 + 需要跟注的量）。当你的胜率（Equity）大于底池赔率时，跟注长期有利。', en: 'Formula: Pot Odds = call amount ÷ (current pot + call amount). When your equity is greater than the pot odds, calling is profitable in the long run.' },
          { type: 'list', zh: ['例：底池 100，对手下注 50，你需要跟注 50', '底池赔率 = 50 ÷ 150 ≈ 33%', '你的听牌有 9 个补牌 ≈ 18% 胜率', '18% < 33%，跟注长期亏损，应弃牌'], en: ['Example: pot is 100, opponent bets 50, you need to call 50', 'Pot odds = 50 ÷ 150 ≈ 33%', 'Your draw has 9 outs ≈ 18% equity', '18% < 33%, calling loses long-term, you should fold'] },
          { type: 'tip', zh: '胜率（Equity）= 你的手牌在摊牌时获胜的概率。GTO策略的核心就是在每个决策点比较EV（期望值）。', en: 'Equity = the probability your hand wins at showdown. The core of GTO strategy is comparing EV (Expected Value) at every decision point.' }
        ]
      },
      {
        id: 'i6-cbet',
        icon: '🛡️',
        titleKey: 'lesson_i6_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '持续进攻（Continuation Bet, C-Bet）是指翻牌前加注的玩家在翻牌后继续下注。这是翻牌后最常见的策略。', en: 'A continuation bet (C-Bet) is when the preflop raiser continues betting on the flop. It\'s the most common postflop strategy.' },
          { type: 'list', zh: ['C-Bet 的频率通常为 55%-75%', '在干燥牌面、有位置时频率更高', '在湿润牌面、多人池时降低频率', '面对紧的对手可以增加频率，面对松的对手降低频率'], en: ['C-Bet frequency is typically 55%-75%', 'Bet more often on dry boards and in position', 'Bet less often on wet boards and in multiway pots', 'Increase frequency vs tight opponents, decrease vs loose ones'] },
          { type: 'tip', zh: '防守 C-Bet：面对小尺度下注（1/3底池）时，用范围中约 60% 的牌防守；面对大尺度下注时，只保留强牌和强听牌。', en: 'Defending against C-Bets: vs small bets (1/3 pot), defend about 60% of your range; vs large bets, keep only strong hands and strong draws.' }
        ]
      }
    ]
  },

  // ============================================
  // 第三级：专业GTO
  // ============================================
  {
    id: 'advanced',
    level: 'advanced',
    icon: '🎓',
    titleKey: 'cur_advanced',
    subtitleKey: 'cur_advanced_sub',
    lessons: [
      {
        id: 'a1-gto',
        icon: '⚛️',
        titleKey: 'lesson_a1_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: 'GTO（Game Theory Optimal，博弈论最优）策略是指一套无论对手如何行动都无法被系统性利用的策略。', en: 'GTO (Game Theory Optimal) strategy is a set of strategies that cannot be systematically exploited, no matter what your opponent does.' },
          { type: 'p', zh: '核心思想来自纳什均衡：当双方都采用最优策略时，任何单方面的偏离都会降低自己的期望值。GTO 追求的是"不可被利用"的基准线。', en: 'Rooted in Nash equilibrium: when both sides play optimally, any unilateral deviation lowers one\'s own EV. GTO seeks an unexploitable baseline.' },
          { type: 'list', zh: ['GTO 不是一套固定打法，而是一个策略体系', 'GTO 包含频率、混合策略和范围平衡', '实际对局中，针对对手弱点的剥削策略往往更赚钱', '顶尖玩家：先掌握 GTO 基准，再用剥削调整'], en: ['GTO is not a fixed style but a strategic framework', 'GTO involves frequencies, mixed strategies, and range balance', 'In practice, exploitative adjustments vs weaknesses often profit more', 'Elite players: master the GTO baseline first, then add exploitative adjustments'] },
          { type: 'tip', zh: '本应用的训练引擎即基于近似 GTO 模型（PioSolver 风格范围），每次练习都会给出最优频率建议。', en: 'This app\'s training engine uses an approximate GTO model (PioSolver-style ranges), giving optimal frequency suggestions on every practice hand.' }
        ]
      },
      {
        id: 'a2-range',
        icon: '🧩',
        titleKey: 'lesson_a2_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '范围（Range）是玩家在特定场景下可能持有的所有手牌集合。GTO 的核心工作就是构建和平衡范围。', en: 'A range is the set of all hands a player could hold in a given spot. Building and balancing ranges is the core work of GTO.' },
          { type: 'list', zh: ['价值范围：为从更差牌获取价值而下注的强牌', '诈唬范围：为迫使更强牌弃牌而下注的弱牌', '混合范围：同手牌在不同频率下采取不同行动', '极化范围：只包含强牌和诈唬牌，没有中间牌', '合并范围：包含价值牌和薄价值牌，用于下注较小'], en: ['Value range: strong hands bet to extract value from worse hands', 'Bluff range: weak hands bet to fold out better hands', 'Mixed range: the same hand takes different actions at different frequencies', 'Polarized range: only strong hands and bluffs, no middling hands', 'Merged range: value hands and thin value bets, used for smaller bets'] },
          { type: 'tip', zh: '经典比例：面对约 2/3 底池的下注，对手需要保持约 60% 的防守频率，你的诈唬才能保持平衡。', en: 'Classic ratio: facing a ~2/3 pot bet, your opponent needs to defend about 60% of the time to keep your bluffs balanced.' }
        ]
      },
      {
        id: 'a3-ev',
        icon: '📊',
        titleKey: 'lesson_a3_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: 'EV（Expected Value，期望值）是每个决策在长期的平均收益。GTO 决策就是选择 EV 最高的行动。', en: 'EV (Expected Value) is the average long-run profit of a decision. GTO play chooses the action with the highest EV.' },
          { type: 'p', zh: '本应用的 EV 分解将每个行动拆解为：价值 EV、弃牌 EV、诈唬 EV 和防守 EV 四个部分，帮助你理解收益来源。', en: 'This app\'s EV breakdown splits each action into: Value EV, Fold EV, Bluff EV, and Defense EV, helping you understand where profit comes from.' },
          { type: 'list', zh: ['价值 EV：你的强牌从更差牌跟注中获得的收益', '弃牌 EV：你的下注迫使对手弃牌获得的收益', '诈唬 EV：弱牌诈唬成功时的收益', '防守 EV：过牌/跟注保持胜率的收益'], en: ['Value EV: profit from worse hands calling your value bets', 'Fold EV: profit from your bets folding out opponent hands', 'Bluff EV: profit when your bluffs succeed', 'Defense EV: profit from checking/calling to realize equity'] },
          { type: 'tip', zh: '当两个行动 EV 接近时，GTO 会采用混合策略——这正是"平衡"的数学来源。', en: 'When two actions have similar EV, GTO mixes between them - this is the mathematical source of "balance".' }
        ]
      },
      {
        id: 'a4-frequency',
        icon: '🎚️',
        titleKey: 'lesson_a4_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '频率（Frequency）与混合策略是 GTO 的核心工具。同一个手牌，在不同频率下可以采取不同行动。', en: 'Frequency and mixed strategies are the core tools of GTO. The same hand can take different actions at different frequencies.' },
          { type: 'list', zh: ['例如 A-K 在翻牌前：80% 加注、20% 跟注', '混合策略让对手无法读取你的手牌', '过度使用某动作（如 100% 加注）会被对手利用', '健康的混合范围通常在 20%-60% 之间'], en: ['E.g. A-K preflop: raise 80%, call 20%', 'Mixing prevents opponents from reading your hand', 'Overusing one action (like 100% raise) is exploitable', 'Healthy mixing frequencies usually range from 20%-60%'] },
          { type: 'p', zh: '本应用的"策略平衡度"评分即基于此原理：频率落在 20%-60% 区间视为健康平衡。', en: 'This app\'s "Balance Score" is based on this principle: frequencies in the 20%-60% range are considered healthy balance.' }
        ]
      },
      {
        id: 'a5-blockers',
        icon: '🚫',
        titleKey: 'lesson_a5_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '阻断效应（Blockers）是指你的手牌"占据"了对手可能持有的组合，从而降低对手特定手牌的概率。', en: 'Blockers refer to your cards "occupying" combinations your opponent could hold, reducing the probability of specific opponent hands.' },
          { type: 'list', zh: ['持有 A 会大幅减少对手 AA 和 AK 的组合数', '持有 K♠ 会减少对手坚果同花（A♠K♠ 等）的可能', '顶级诈唬手牌：如 A5s、KQ 等带有阻断的牌', '阻断效应让诈唬更安全、价值下注更精准'], en: ['Holding an Ace significantly reduces opponent AA and AK combos', 'Holding K♠ reduces the chance of opponent\'s nut flush (A♠K♠ etc.)', 'Premium bluffing hands: A5s, KQ etc. that block opponent combos', 'Blockers make bluffs safer and value bets more precise'] },
          { type: 'tip', zh: '这是为什么 A5s 是经典 3-bet 诈唬手牌：它既阻断 AA/KK，又有同花顺潜力。', en: 'This is why A5s is a classic 3-bet bluffing hand: it blocks AA/KK while having straight and flush potential.' }
        ]
      },
      {
        id: 'a6-3bet',
        icon: '🔄',
        titleKey: 'lesson_a6_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '3-bet 是翻牌前的关键武器：面对对手的加注再次加注。它分为价值 3-bet 和诈唬 3-bet 两部分。', en: 'The 3-bet is a key preflop weapon: re-raising after an opponent\'s raise. It\'s split into value 3-bets and bluff 3-bets.' },
          { type: 'list', zh: ['价值 3-bet：QQ+、AK 等顶级手牌', '诈唬 3-bet：A5s、A4s、KQs 等阻断型手牌', '面对 3-bet 的防守：4-bet（QQ+、AK）或跟注（中强牌）', '4-bet 之后基本只剩 AA、KK、AK 的冲突'], en: ['Value 3-bet: QQ+, AK and other premium hands', 'Bluff 3-bet: A5s, A4s, KQs and other blocker hands', 'Defending vs 3-bets: 4-bet (QQ+, AK) or call (medium-strong hands)', 'After a 4-bet, ranges collapse to mostly AA, KK, AK'] },
          { type: 'tip', zh: '位置决定 3-bet 范围：后位可以更宽地 3-bet 诈唬，因为你有位置优势可以拿下更多底池。', en: 'Position shapes your 3-bet range: you can 3-bet bluff wider from late position because your positional edge wins more pots.' }
        ]
      },
      {
        id: 'a7-exploit',
        icon: '🕵️',
        titleKey: 'lesson_a7_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '剥削（Exploitation）是针对对手偏离 GTO 的弱点进行针对性调整，以获得超过 GTO 基准线的收益。', en: 'Exploitation is making targeted adjustments against opponents\' GTO deviations to earn more than the GTO baseline.' },
          { type: 'list', zh: ['对手弃牌过多 → 增加诈唬频率', '对手跟注过多 → 减少诈唬、增加薄价值下注', '对手过度激进 → 收紧范围、用强牌设陷阱', '对手被动 → 拥有更多主动权，多价值下注'], en: ['Opponent folds too much → bluff more often', 'Opponent calls too much → bluff less, value bet thinner', 'Opponent over-aggressive → tighten up, trap with strong hands', 'Opponent passive → take initiative, value bet more'] },
          { type: 'tip', zh: '正确路线：先建立 GTO 基准（不可被利用），再对特定对手使用剥削调整（最大化利润），并随时准备回到基准。', en: 'The right path: build a GTO baseline first (unexploitable), then apply exploitative adjustments vs specific opponents (maximize profit), ready to return to baseline anytime.' }
        ]
      }
    ]
  },

  // ============================================
  // 第四级：大师实战
  // ============================================
  {
    id: 'master',
    level: 'master',
    icon: '👑',
    titleKey: 'cur_master',
    subtitleKey: 'cur_master_sub',
    lessons: [
      {
        id: 'm1-postflop-dt',
        icon: '🌳',
        titleKey: 'lesson_m1_title',
        duration: '12min',
        blocks: [
          { type: 'p', zh: '翻牌后决策树（Decision Tree）把每一手牌拆解成一系列决策节点：翻牌下注或过牌、转牌再评估、河牌收尾。高级玩家在脑中同时模拟"我的范围 vs 对手范围"的整棵决策树。', en: 'A postflop decision tree breaks every hand into a chain of decision nodes: bet or check the flop, re-evaluate on the turn, finish on the river. Advanced players simulate the whole tree of "my range vs opponent range" simultaneously.' },
          { type: 'list', zh: ['范围优势（Range Advantage）：你的范围整体强于对手，可以更频繁地下注施压', '坚果优势（Nut Advantage）：你拥有更多极强牌，允许更大尺度下注', 'SPR（筹码底池比）：底池越深，双方可操作空间越大', '杠杆（Leverage）：剩余筹码越多，转牌/河牌的下注威胁越大'], en: ['Range advantage: your overall range is stronger, allowing more frequent betting pressure', 'Nut advantage: you hold more nut hands, enabling larger bet sizing', 'SPR (Stack-to-Pot Ratio): deeper stacks mean more room to maneuver', 'Leverage: with more chips behind, threats of turn/river bets are bigger'] },
          { type: 'p', zh: '经典原则：范围优势 + 坚果优势 → 大尺度高频下注；只有范围优势 → 中尺度中等频率；无优势 → 大量过牌、缩小下注范围。', en: 'Classic rule: range edge + nut edge → bet big and often; range edge only → bet medium at medium frequency; no edge → check a lot and narrow your betting range.' },
          { type: 'tip', zh: '练习建议：每次翻牌前先问自己三个问题——我的范围领先吗？我有坚果组合吗？转牌和河牌哪些牌对我的范围有利？', en: 'Drill: before acting on the flop, ask three questions - Does my range lead? Do I hold nut combos? Which turn/river cards favor my range?' }
        ]
      },
      {
        id: 'm2-multiway',
        icon: '👥',
        titleKey: 'lesson_m2_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '多路底池（3人以上进入翻牌）是新手到高手的重要分水岭。每多一位对手，你的手牌实现胜率的能力就下降一档。', en: 'Multiway pots (3+ players to the flop) are a major milestone between novice and expert. Each extra opponent reduces how well your hand realizes its equity.' },
          { type: 'list', zh: ['范围大幅收紧：多路底池只玩强牌和强听牌', '下注频率显著降低：没有坚果优势时多过牌', '价值下注尺度加大：多人跟注，薄价值会亏', '诈唬减少：击中概率被多人稀释'], en: ['Tighten ranges sharply: only strong hands and strong draws multiway', 'Bet far less often: check a lot without the nut edge', 'Value bet bigger: with multiple callers, thin value loses', 'Bluff less: the chance of someone hitting is multiplied'] },
          { type: 'p', zh: '多路底池的 EV 陷阱：翻牌前看似可以玩的边缘牌（如小同花连张），在三人池中会频繁被迫弃牌，导致大量 EV 流失。', en: 'The EV trap of multiway pots: marginal hands that look playable preflop (like small suited connectors) get forced to fold constantly in three-way pots, leaking significant EV.' },
          { type: 'tip', zh: '口诀：人越多，牌越强，注越大，诈越少。', en: 'Mnemonic: more players, stronger hands, bigger bets, fewer bluffs.' }
        ]
      },
      {
        id: 'm3-shortstack',
        icon: '📏',
        titleKey: 'lesson_m3_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '短码（SPR 小于 3）是牌局的"最后阶段"：翻牌后只有一次或零次全下空间。策略从"翻牌后技术"转变为"翻牌前简化决策"。', en: 'Short stacks (SPR under 3) are the endgame: only one or zero all-in streets remain postflop. Strategy shifts from postflop technique to simplified preflop decisions.' },
          { type: 'list', zh: ['SPR < 1：顶对即全下，几乎没有弃牌空间', 'SPR 1-3：翻牌圈定胜负，先算出全下方案', '短码开牌范围加宽：小对子和同花连张更有价值', '短码跟注范围收紧：底池赔率计算必须精确'], en: ['SPR < 1: top pair is an auto all-in, almost no folding room', 'SPR 1-3: the flop decides the hand; compute the all-in plan first', 'Widen short-stack opening ranges: small pairs and suited connectors gain value', 'Tighten short-stack calling ranges: pot odds must be exact'] },
          { type: 'p', zh: '翻前全下评估（Push/Fold）：当筹码低于 12 BB 时，游戏简化为"全下或弃牌"与"全下或跟注"两类决策，用标准图表即可覆盖。', en: 'Push/Fold evaluation: below 12 BB, the game simplifies to "push or fold" and "push or call" decisions, fully covered by standard charts.' },
          { type: 'tip', zh: '短码最有价值的手牌：大对子、双高张（A-K、A-Q）、以及带阻断的 A-x。避免用小同花连张翻牌前全下。', en: 'Most valuable short-stack hands: big pairs, two overcards (A-K, A-Q), and Ace-x with blockers. Avoid shoving small suited connectors.' }
        ]
      },
      {
        id: 'm4-tournament',
        icon: '🏆',
        titleKey: 'lesson_m4_title',
        duration: '12min',
        blocks: [
          { type: 'p', zh: '锦标赛与现金局完全不同：名次奖励结构（ICM）会让筹码的边缘价值随淘汰临近而变形。', en: 'Tournaments differ fundamentally from cash games: the prize structure (ICM) warps the marginal value of chips as eliminations approach.' },
          { type: 'list', zh: ['ICM 压力：钱圈附近避免与大筹码无谓冲突', '泡沫阶段：小筹码被迫紧缩，大筹码可强势施压', '盲注压力：盲注上涨逼迫你加快节奏', '最终桌：短筹码全下频率大幅提高'], en: ['ICM pressure: avoid pointless clashes with big stacks near the bubble', 'Bubble stage: short stacks are forced to tighten, big stacks can apply pressure', 'Blind pressure: rising blinds force a faster pace', 'Final table: short stacks shove far more frequently'] },
          { type: 'p', zh: '锦标赛关键指标：M 值（筹码 ÷ 盲注总量）。M > 20 可正常游戏；M 10-20 收紧但保持攻击性；M < 10 进入全下/弃牌模式。', en: 'Key tournament metric: the M-ratio (stack ÷ total blinds). M > 20 play normally; M 10-20 tighten but stay aggressive; M < 10 enter push/fold mode.' },
          { type: 'tip', zh: '在奖励圈跳升前，用小筹码全下换取翻倍是核心策略；接近跳升时反而要避免全下被淘汰。', en: 'Before prize jumps, shoving as a short stack for a double-up is core strategy; right before a jump, avoid getting eliminated.' }
        ]
      },
      {
        id: 'm5-bluff-read',
        icon: '🧠',
        titleKey: 'lesson_m5_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '高级诈唬不是"乱赌"，而是建立在组合数与阻断效应上的精确计算：选对诈唬的牌，选对诈唬的时机。', en: 'Advanced bluffing is not gambling - it is precise math of combos and blockers: choosing the right hands and the right moments to bluff.' },
          { type: 'list', zh: ['组合数计算：AK 有 16 种组合（4 同花 + 12 不同花），口袋对只有 6 种', '选择阻断牌诈唬：A5s 阻断 AA/KK 组合', '选择无阻断牌跟注：接注时避免拿对手可能诈唬的牌', '牌局阅读：从行动频率推断对手范围'], en: ['Combo counting: AK has 16 combos (4 suited + 12 offsuit); a pocket pair has only 6', 'Bluff with blockers: A5s blocks AA/KK combos', 'Call without blockers: avoid holding the very cards your opponent might be bluffing', 'Hand reading: infer opponent ranges from action frequencies'] },
          { type: 'p', zh: '诈唬的价值公式：下注大小 ÷（下注大小 + 底池）× 100% = 需要的弃牌率。1/2 底池下注需要对手弃牌 33% 才保本。', en: 'Bluff value formula: bet ÷ (bet + pot) × 100% = required fold equity. A half-pot bet needs the opponent to fold 33% to break even.' },
          { type: 'tip', zh: '把"看穿"变数据：给每位对手记录 3 个数据——翻牌后弃牌率、对下注的跟注率、河牌跟注倾向。三手牌后即可调整你的诈唬频率。', en: 'Turn reads into data: track 3 numbers per opponent - postflop fold rate, call rate vs bets, and river calling tendency. After three hands you can adjust your bluff frequency.' }
        ]
      }
    ]
  },
  // ============================================
  // 第五级：顶尖专家
  // ============================================
  {
    id: 'expert',
    level: 'expert',
    icon: '🔮',
    titleKey: 'cur_expert',
    subtitleKey: 'cur_expert_sub',
    lessons: [
      {
        id: 'x1-exploit',
        icon: '🎯',
        titleKey: 'lesson_x1_title',
        duration: '12min',
        blocks: [
          { type: 'p', zh: '剥削性策略（Exploitative Play）是职业玩家的核心武器：当对手偏离 GTO 平衡时，用针对性的调整把偏离变成稳定利润。', en: 'Exploitative play is the pro player\'s core weapon: when opponents deviate from GTO balance, turn their leaks into steady profit with targeted adjustments.' },
          { type: 'list', zh: ['识别漏洞：跟注过多者→收紧诈唬、放大价值下注；弃牌过多者→增加诈唬频率', '频率优先于手牌：先判断对手的行动频率，再选择你的应对策略', '调整的代价：偏离 GTO 会让你的策略本身变得可被剥削，需在牌局内动态回正', '对手建模：给每位对手建立"紧/松、被动/激进"四象限画像'], en: ['Spot leaks: vs over-callers → bluff less and size value bets bigger; vs over-folders → bluff more often', 'Frequency first: read your opponent\'s action frequencies before choosing your line', 'Cost of adjustment: deviating from GTO makes you exploitable too - rebalance within the session', 'Player modeling: build a tight/loose, passive/aggressive quadrant profile for each opponent'] },
          { type: 'p', zh: '剥削的边界：只用"足够便宜"的调整。若调整幅度超过 GTO 策略 20%，你面对有经验的对手时会把自己暴露在反剥削之下。', en: 'The boundary of exploitation: only make adjustments that are cheap enough. If a deviation exceeds 20% of GTO strategy, you expose yourself to counter-exploitation from experienced opponents.' },
          { type: 'tip', zh: '实战检查单：每次行动前问——对手最频繁犯的错误是什么？我的调整是否针对它？这个调整让我付出多少 EV 代价？', en: 'Session checklist: before each action ask - what is this opponent\'s most frequent mistake? Does my adjustment target it? How much EV does this adjustment cost me?' }
        ]
      },
      {
        id: 'x2-multiway-pro',
        icon: '👥',
        titleKey: 'lesson_x2_title',
        duration: '12min',
        blocks: [
          { type: 'p', zh: '多路底池的职业打法：对手越多，你的范围越要"实现胜率"导向——选择那些在多人翻牌后能稳定兑现价值的组合。', en: 'Pro-level multiway play: the more opponents, the more your range must be equity-realization oriented - pick combos that reliably convert value on multiway flops.' },
          { type: 'list', zh: ['位置即价值：多路底池中位置价值放大，翻牌后最后行动能低价看到摊牌', '范围分层：翻牌圈用"下注/过牌-加注/过牌-跟注"三层金字塔分配强牌', '坚果优势主导：多路底池只在下注层保留坚果组合，放弃薄价值', '防御性下注：用中等牌力下注阻止后位免费看牌'], en: ['Position is value: in multiway pots positional value amplifies - acting last lets you see cheap showdowns', 'Range layering: use a bet/check-raise/check-call three-layer pyramid to distribute your strong hands', 'Nut edge rules: only keep nutted combos in the betting layer multiway; drop thin value', 'Defensive betting: bet medium hands to deny free cards to players behind'] },
          { type: 'p', zh: '多路底池的 EV 数学：三人池中，你的下注必须让两位对手合计达到 33% 弃牌率才能保本，且任一对手的强牌都会让你加倍亏损。', en: 'Multiway EV math: in a three-way pot, your bet needs a combined 33% fold equity from both opponents to break even, and any opponent\'s strong hand costs you double.' },
          { type: 'tip', zh: '决策准则：三人以上进入翻牌时，默认"过牌或下注坚果"，中间牌力一律过牌——这是最简单有效的多路纪律。', en: 'Decision rule: with 3+ players to the flop, default to "check, or bet the nuts" - everything in between checks. It is the simplest and most effective multiway discipline.' }
        ]
      },
      {
        id: 'x3-icm-deep',
        icon: '🏆',
        titleKey: 'lesson_x3_title',
        duration: '12min',
        blocks: [
          { type: 'p', zh: '决赛桌 ICM（Independent Chip Model）：剩余玩家越少，名次奖励的边际差异越大，筹码的"安全边际"价值远超其面值。', en: 'Final-table ICM: the fewer players remain, the bigger the marginal gap between pay jumps - the "survival value" of chips far exceeds their face value.' },
          { type: 'list', zh: ['短码的杠杆：决赛桌短码全下频率最高，大筹码需要为筹码差距支付"ICM 税"', '大筹码的束缚：面对短码全下，大筹码拿边缘牌要弃牌，避免送对手翻倍', '泡沫与跳升：在奖金跳升前避免全下对抗覆盖你的筹码', 'ICM 枪口：短码在按钮位可全下任意两张牌，因为翻倍收益远大于出局风险'], en: ['Short-stack leverage: on the final table short stacks shove most often, and big stacks pay an "ICM tax" for their chip lead', 'Big-stack constraints: vs short-stack shoves, fold marginal hands rather than doubling an opponent up', 'Bubbles and jumps: avoid shoving into a covering stack right before a prize jump', 'ICM gun: a short stack on the button can shove any two cards - the double-up payoff outweighs the bust risk'] },
          { type: 'p', zh: 'ICM 反直觉结论：锦标赛中经常出现"弃掉 AA"的正确决策——当你的出局会让奖金大幅缩水而翻倍收益有限时，弃牌反而 +EV。', en: 'Counterintuitive ICM: folding AA can be correct in tournaments - when busting craters your payout while the double-up gain is limited, folding becomes +EV.' },
          { type: 'tip', zh: '决赛桌快速估值：筹码 ÷ 平均筹码 × 奖金池 ÷ 剩余人数 = 你的筹码近似"现金价值"，用这个值对比全下的期望收益。', en: 'Quick final-table valuation: (stack ÷ average stack) × prize pool ÷ players left ≈ your chips\' cash value. Compare this against any all-in EV decision.' }
        ]
      },
      {
        id: 'x4-mixed',
        icon: '🎲',
        titleKey: 'lesson_x4_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '混合策略（Mixed Strategy）是 GTO 的"随机化艺术"：同一手牌在不同频率下混合跟注、加注或弃牌，让对手无法反剥削。', en: 'Mixed strategy is the art of randomization in GTO: playing the same hand with mixed call/raise/fold frequencies so opponents cannot counter-exploit you.' },
          { type: 'list', zh: ['为什么混合：纯策略可被对手精确锁定范围，混合策略让每次行动都保留信息', '经典混合：AA 在翻牌前以 80% 加注 / 20% 跟注混合，隐藏牌力', '随机化工具：用纳什均衡频率表 + 随机数种子实现不可预测性', '混合的代价：混合策略通常 EV 略低于纯策略，价值在于长期不可读'], en: ['Why mix: pure strategies let opponents lock your range; mixing keeps information hidden on every action', 'Classic mix: AA mixed 80% raise / 20% call preflop to disguise hand strength', 'Randomization tools: Nash equilibrium frequency tables plus random seeds for unpredictability', 'The cost: mixed lines are usually slightly lower EV than pure ones - the value is long-term unreadability'] },
          { type: 'p', zh: '什么时候必须混合：只有你的策略出现"零 EV 临界点"时才需要混合。其他时候，明确的下注或过牌仍是主流。', en: 'When mixing is required: only at zero-EV indifference points. Everywhere else, clear betting or checking should remain the norm.' },
          { type: 'tip', zh: '实操建议：把混合策略保留在 3-4 个"教科书混合点"（如翻牌前 AA、翻牌圈强听牌），不要过度随机化，否则只是制造噪声。', en: 'Practice advice: reserve mixing for 3-4 textbook spots (like preflop AA, strong draws on the flop). Over-randomizing just creates noise.' }
        ]
      },
      {
        id: 'x5-dynamic',
        icon: '⚡',
        titleKey: 'lesson_x5_title',
        duration: '12min',
        blocks: [
          { type: 'p', zh: '动态调整（Dynamic Adjustments）是把 GTO 从"静态公式"变成"活系统"的能力：每一手牌都是更新对手画像的数据点。', en: 'Dynamic adjustment turns GTO from a static formula into a living system: every hand is a data point that updates your opponent profile.' },
          { type: 'list', zh: ['贝叶斯更新：每手牌按行动调整对手"频率画像"的置信度', '分层对手画像：策略型/数据型/情绪型三类对手用不同应对', 'session 内校准：前 20 手建立基线，之后每 5 手重新校准一次', '反调整检测：当对手明显针对你调整时，快速回到 GTO 中立线'], en: ['Bayesian updating: adjust your confidence in the opponent\'s frequency profile with every action', 'Tiered profiles: handle strategic, statistical, and emotional opponents differently', 'In-session calibration: build a baseline in the first 20 hands, recalibrate every 5 hands', 'Counter-adjustment detection: when an opponent clearly targets you, snap back to the GTO neutral line'] },
          { type: 'p', zh: '动态平衡的黄金法则：你的策略越偏离 GTO，你对对手画像的依赖就越重；画像每错一分，你的损失就放大一分。', en: 'The golden rule of dynamic balance: the more you deviate from GTO, the more you depend on your reads; every error in the read is amplified into your losses.' },
          { type: 'tip', zh: '完整学习闭环：训练→记录→复盘→调整。每次训练后用错题记录定位弱点，用针对性训练强化，再回到牌桌验证调整。', en: 'Full learning loop: train → record → review → adjust. After each session use your mistake log to pinpoint weaknesses, drill them with targeted practice, then verify adjustments at the table.' }
        ]
      }
    ]
  },
  // ============================================
  // 第六级：风格对抗
  // ============================================
  {
    id: 'style',
    level: 'style',
    icon: '♟️',
    titleKey: 'cur_style',
    subtitleKey: 'cur_style_sub',
    lessons: [
      {
        id: 's1-quadrant',
        icon: '🗺️',
        titleKey: 'lesson_s1_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '玩家风格四象限是扑克社交的第一张地图：纵轴"紧/松"看你玩多少手牌，横轴"被动/激进"看你怎么玩。两者组合出四类基础角色。', en: 'The player-style quadrant is the first map of poker sociology: the vertical axis "tight/loose" measures how many hands you play, the horizontal "passive/aggressive" measures how you play them. Together they form four archetypes.' },
          { type: 'list', zh: ['紧弱（Tight-Passive / Rock）：玩得少、赢得小——翻牌前只玩强牌，翻牌后被动过牌跟注', '紧凶（Tight-Aggressive / TAG）：玩得少、下注狠——最常被推荐的盈利风格', '松弱（Loose-Passive / Calling Station）：玩得多、被动跟注——"跟注站"', '松凶（Loose-Aggressive / LAG）：玩得多、下注狠——高波动进攻型'], en: ['Tight-Passive (Rock): plays few hands, wins little - only strong cards preflop, passive check-calls postflop', 'Tight-Aggressive (TAG): plays few, bets hard - the most recommended profitable style', 'Loose-Passive (Calling Station): plays many, calls passively - the "calling station"', 'Loose-Aggressive (LAG): plays many, bets hard - high-variance attacker'] },
          { type: 'p', zh: '识别口诀：看入池率判断紧松（一桌 9 人，平均每手 20% 入池）；看加注率判断被动/激进（紧凶与松凶的加注远多于被动型）。', en: 'Reading mnemonic: VPIP (hands played) tells tight vs loose - about 20% is average at a full table; PFR (preflop raise) tells passive vs aggressive - aggressive types raise far more.' },
          { type: 'tip', zh: '实战优先顺序：先打"松弱"与"紧弱"——他们的漏洞最大、最稳定；紧凶最难对付；松凶波动大，耐心即可赢。', en: 'Table priority: target Loose-Passive and Tight-Passive first - their leaks are biggest and most stable; TAGs are toughest; against LAGs just be patient.' }
        ]
      },
      {
        id: 's2-rock',
        icon: '🪨',
        titleKey: 'lesson_s2_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '紧弱型（Rock，岩石）是最"容易读"的对手：他入池的牌一定强，但他几乎不加注、不给压力。他输的筹码全部来自被动。', en: 'The Rock is the most readable opponent: when he enters a pot his hand is strong, yet he rarely raises and never pressures. He bleeds chips entirely through passivity.' },
          { type: 'list', zh: ['偷盲首选：岩石在盲注位频繁弃牌，从按钮和小盲位多加注偷底', '诈唬有效：他拿到中等牌就会弃给激进下注，用诈唬频率锁定他', '价值不要"薄"：他加注时基本是强牌，你的顶对别过度投入', '翻牌后压制：他很少反加，你可以用连续下注（C-bet）持续施压'], en: ['Steal blinds first: Rocks fold blinds constantly - raise more from button and small blind', 'Bluffs work: he folds medium hands to aggression - lock in with bluff frequency', 'Value thinner loses: when he raises it is almost always a strong hand - don\'t overcommit top pair', 'Postflop pressure: he rarely check-raises, so fire continuous bets (C-bets) freely'] },
          { type: 'p', zh: '岩石的反制：他偶尔会拿 AA/KK 埋伏。判断信号——他突然主动加注、突然反加，说明他要么是坚果要么在保护强牌，果断弃掉边缘牌。', en: 'The Rock\'s counter: he occasionally traps with AA/KK. The signal - a sudden voluntary raise or check-raise means nuts or protection. Fold your marginal hands decisively.' },
          { type: 'tip', zh: '一句话策略：对岩石"多偷、多诈、少跟注他的加注"，这是桌面上最稳定的利润来源之一。', en: 'One-line strategy: against Rocks, steal more, bluff more, and rarely call their raises - one of the most stable profits at the table.' }
        ]
      },
      {
        id: 's3-station',
        icon: '🎣',
        titleKey: 'lesson_s3_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '松弱型（Calling Station，跟注站）的最大特征：跟注到底，很少弃牌也很少加注。他不在乎你的下注，只看自己有没有成牌。', en: 'The Calling Station\'s signature: calls to the end, rarely folds and rarely raises. He ignores your bet sizes and only looks at whether he made a hand.' },
          { type: 'list', zh: ['放弃诈唬：跟注站不会弃牌，对他诈唬是纯送钱', '放大价值：顶对、两对、三条都往大打，他会用差牌支付', '薄价值下注：中等牌力也值得连下三街，因为他用任何成牌跟注', '别过度诈唬-加注：他用第二对也能跟你的反加'], en: ['Never bluff: Stations do not fold - bluffing them is pure charity', 'Maximize value: top pair, two pair, sets all bet big - he pays with worse', 'Thin value: medium hands can bet all three streets, because he calls with any made hand', 'Avoid fancy check-raises: he calls your raise with second pair anyway'] },
          { type: 'p', zh: '跟注站的盈利模型：你的目标不是让他弃牌，而是让他用差牌"多付一注"。标准策略是价值下注三连，直到他加注或全下。', en: 'The Station profit model: your goal is not folds but making him "pay one extra street" with worse hands. The standard line is three streets of value until he raises or shoves.' },
          { type: 'tip', zh: '误区提醒：跟注站偶尔赢大底池会让你"上头"——记住长期 EV，他是你最重要的印钞机，永远别因为他追牌成功而改变打法。', en: 'Reality check: Stations occasionally win big pots and tilt you - remember long-run EV. He is your most important ATM; never change your play because he sucked out.' }
        ]
      },
      {
        id: 's4-tag',
        icon: '⚖️',
        titleKey: 'lesson_s4_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '紧凶型（TAG，常规紧凶）是"教科书打法"的化身：入池少而精、下注果断、位置感强。与 TAG 对抗没有免费午餐，只能靠技术细节。', en: 'The TAG is the textbook player: selective entries, decisive betting, strong positional sense. There are no free lunches against TAGs - only technical edges.' },
          { type: 'list', zh: ['尊重他的加注：TAG 加注范围=强牌+部分诈唬，用紧范围防守', '位置是生命线：优先在有利位置与他交手，翻牌后多拿免费摊牌', '利用 C-bet 倾向：他翻牌圈下注频率高，用加注测试他的中等牌', '避免大底池对抗：没有坚果优势时，别和他打到全下'], en: ['Respect his raises: a TAG raise range is strong hands plus some bluffs - defend tightly', 'Position is life: play him in position and take free showdowns postflop', 'Exploit C-bet habits: he fires the flop often - raise to test his medium hands', 'Avoid huge pots: without the nut edge, do not play for stacks against him'] },
          { type: 'p', zh: '对付 TAG 的关键：他的漏洞不在"打错"，而在"频率可预测"。他几乎总在正确的位置下注正确的大小——因此你的反制是让他的频率失效（加注到他的弃牌区）。', en: 'The key vs TAG: his leak is not misplay but predictability. He bets the right size in the right spots almost every time - your counter is breaking his frequencies by raising into his fold zone.' },
          { type: 'tip', zh: '一句话策略：对 TAG"少偷、多利用位置、用加注测试他的中等牌"，赢他靠细节而不是漏洞。', en: 'One-line strategy: against TAGs steal less, exploit position, and test medium hands with raises - win on details, not leaks.' }
        ]
      },
      {
        id: 's5-lag',
        icon: '🐅',
        titleKey: 'lesson_s5_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '松凶型（LAG）是风格光谱的另一端：入池超过 30%、加注不断、持续施压。他制造大量"压力点"逼你犯错。', en: 'The LAG sits at the other end of the spectrum: VPIP over 30%, constant raising, relentless pressure. He manufactures endless "pressure points" to force your mistakes.' },
          { type: 'list', zh: ['收紧跟注：他对抗你的宽范围频繁加注，用紧且强的范围迎战', '3-bet 武器化：在有利位置用 3-bet 惩罚他的偷盲，他会弃掉大部分加注牌', '耐心等待：他 60% 的入池是垃圾牌，等一手强牌拿下他整个筹码', '别用弱牌跟注到底：他河牌的下注一半是诈唬，一半是真牌，用"阻断+坚果"接注'], en: ['Tighten calls: he 3-bets and raises broadly - battle with a tight, strong range', 'Weaponize 3-bets: punish his steals with positional 3-bets; he folds most of his raise range', 'Be patient: 60% of his entries are trash - wait for one strong hand to stack him', 'Do not call down weak: his river bets are half bluff, half value - call with blockers and nutted hands'] },
          { type: 'p', zh: '对抗 LAG 的波动管理：他会用连续诈唬夺走你几个底池，然后一次翻倍输掉全部。你的纪律是把底池控制在"他诈唬能赢、真牌要付钱"的区间。', en: 'Variance management vs LAG: he will steal a few pots with relentless bluffs, then lose it all on one double-up. Your discipline: keep pots where his bluffs win little but his real hands pay full price.' },
          { type: 'tip', zh: '一句话策略：对 LAG"紧范围 + 位置 3-bet + 等坚果"，让他用自己的激进淹死自己。', en: 'One-line strategy: against LAGs, tight range + positional 3-bets + waiting for the nuts. Let his aggression drown him.' }
        ]
      },
      {
        id: 's6-maniac',
        icon: '🤪',
        titleKey: 'lesson_s6_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '浪型（Maniac，疯子）是"松凶放大版"：翻牌前几乎什么都玩，翻牌后动不动全下或大额加注。他的目标不是赢钱，是"摧毁牌桌"。', en: 'The Maniac is a hyper-LAG: plays almost every hand preflop and shoves or overbets postflop constantly. His goal is not profit but destroying the table.' },
          { type: 'list', zh: ['翻牌前极紧：只玩对子、A-x 与双高张，其他全弃，等大对子与大 A 同花', '他的全下范围：几乎任意两张牌，别被他的气势吓到', '拿价值牌接全下：顶对+、听坚果可以跟注，边缘听牌放弃', '别试图诈唬他：疯子从不弃牌，你的诈唬只会壮大他的底池'], en: ['Be extremely tight preflop: only pairs, A-x and big suited hands - wait for big pairs and A-K/A-Q', 'His shove range: almost any two cards - do not be intimidated', 'Call shoves with value: top pair plus and nut draws call; marginal draws fold', 'Never bluff him: Maniacs never fold - bluffs only grow his pots'] },
          { type: 'p', zh: '疯子的数学：他每手牌大约 35% 概率中一点东西，但 65% 是空气。你只要保证自己拿价值牌时跟注，就能在长期把他的"疯狂"变成你的利润。', en: 'Maniac math: he improves about 35% of the time but is bluffing air 65%. As long as you call with value hands, his "insanity" becomes your long-run profit.' },
          { type: 'tip', zh: '防上头提醒：疯子会在你弃牌后亮出空气牌炫耀——那是他的战术。深呼吸，继续等牌，用一手好牌终结他。', en: 'Anti-tilt tip: Maniacs show bluffs after you fold to taunt you - that is the tactic. Breathe, keep waiting, and end him with one good hand.' }
        ]
      },
      {
        id: 's7-reading',
        icon: '🔍',
        titleKey: 'lesson_s7_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '快速读人是风格对抗的"起手式"：进入牌桌的前 20 手，你不需要赢钱，只需要建立每位对手的风格画像。', en: 'Quick reading is the opening move of style play: in the first 20 hands at any table, your job is not profit but building a style profile for every opponent.' },
          { type: 'list', zh: ['VPIP（自愿入池率）：看他有多少手跟注/加注，低于 15% 紧，超过 30% 松', 'PFR（翻牌前加注率）：加注多=激进，只跟注=被动', '翻牌后三问：他下注多吗？他弃牌快吗？他拿边缘牌跟注到底吗？', '行动节奏：秒弃=牌弱，长考后加注=可能强牌，这些时间信号都很真实'], en: ['VPIP (voluntarily put money in pot): below 15% is tight, above 30% is loose', 'PFR (preflop raise): many raises = aggressive, only calls = passive', 'Three postflop questions: does he bet often? Does he fold quickly? Does he call down with marginal hands?', 'Action timing: instant folds = weak; long tank then raise = likely strong - timing reads are real'] },
          { type: 'p', zh: '风格是会变的：筹码变短、输上头、大盲临近等都会改变对手行为。每 20 手重新校准一次画像，比固执地相信第一印象重要得多。', en: 'Styles drift: short stacks, tilt, and approaching blinds change behavior. Recalibrate every 20 hands - updating your reads beats trusting first impressions.' },
          { type: 'tip', zh: '实战检查单：开桌 5 分钟内完成——①谁是跟注站（主要利润源）②谁最紧（偷盲目标）③谁最浪（等待价值牌）④谁最难读（避开大底池）。', en: 'Session checklist: within 5 minutes of sitting - 1) who is the Station (main profit source) 2) who is tightest (steal target) 3) who is loosest (wait for value) 4) who is unreadable (avoid big pots).' }
        ]
      }
    ]
  },
  // ============================================
  // 第七级：翻牌后艺术
  // ============================================
  {
    id: 'art',
    level: 'art',
    icon: '🎨',
    titleKey: 'cur_art',
    subtitleKey: 'cur_art_sub',
    lessons: [
      {
        id: 'art1-cbet',
        icon: '🔥',
        titleKey: 'lesson_art1_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '持续下注（C-bet）是翻牌后最常用的武器：作为翻牌前加注者，你在翻牌圈继续下注，逼迫对手在"没中牌"时弃牌。', en: 'The continuation bet (C-bet) is the most common postflop weapon: as the preflop raiser, you bet again on the flop to force folds from missed hands.' },
          { type: 'list', zh: ['C-bet 的频率逻辑：单挑翻牌后默认 60-75% 下注，多人底池降至 30-40%', '干燥牌面多下注：如 K-7-2 彩虹面，对手很少中牌，下注收益高', '潮湿牌面少下注：如 9-8-6 同花面，对手听牌多，小注会被跟', '范围优势决定频率：你的范围越强，C-bet 越频繁'], en: ['Frequency logic: heads-up default 60-75%, multiway drop to 30-40%', 'Bet dry boards more: on K-7-2 rainbow opponents rarely connect - high EV', 'Bet wet boards less: on 9-8-6 two-tone, opponents have many draws and will call', 'Range edge drives frequency: the stronger your range, the more you C-bet'] },
          { type: 'p', zh: 'C-bet 尺度的两大流派：小注（33%）用于范围广泛、平衡诈唬与价值；大注（75%+）用于坚果优势明显的牌面，两者都优于固定 50%。', en: 'Two C-bet sizing schools: small (33%) for wide ranges balancing bluff and value; large (75%+) on nut-heavy boards. Both beat a lazy fixed 50%.' },
          { type: 'tip', zh: 'C-bet 后的反制预案：对手跟注后，转牌要考虑他"卡顺+中顶对"的范围；对手加注时，用"强牌继续、听牌跟注、空气弃牌"三层应对。', en: 'Prepare responses: after a call, the turn brings his draw+top-pair range; after a raise, respond in three layers - continue with strong, call with draws, fold with air.' }
        ]
      },
      {
        id: 'art2-checkraise',
        icon: '🌀',
        titleKey: 'lesson_art2_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '过牌-加注（Check-Raise）是翻牌后最"有力量"的动作：你让出先手，诱导对手下注，再突然加注——一次拿回主动权并放大底池。', en: 'The check-raise is the most powerful postflop move: you yield the lead, invite a bet, then suddenly raise - reclaiming initiative and inflating the pot at once.' },
          { type: 'list', zh: ['价值型过牌加注：坚果或超强牌，让对手掉入陷阱', '诈唬型过牌加注：用强听牌（花顺双抽）加注，兼有弃牌率与成牌率', '频率纪律：过牌加注频率过高会暴露，通常低于 10%', '位置关键：在不利位置过牌加注最有威力，有利位置很少使用'], en: ['Value check-raise: nuts and monsters - spring the trap', 'Bluff check-raise: strong draws (combo draws) with both fold equity and equity', 'Frequency discipline: check-raise too often exposes you - usually under 10%', 'Position matters: most powerful out of position; rarely used in position'] },
          { type: 'p', zh: '过牌加注的数学：对手下注 50% 底池，你加注到 3 倍，他需要 33% 胜率才能继续。你的强牌比例必须与诈唬比例匹配，否则他永远弃牌或永远跟注。', en: 'Check-raise math: vs a half-pot bet, raising 3x means he needs 33% equity to continue. Your value-to-bluff ratio must match, or he either always folds or always calls.' },
          { type: 'tip', zh: '心理博弈：偶尔用"慢打"（过牌-跟注强牌）制造平衡，让对手不敢随便偷你的过牌——这样你的过牌范围才值得被尊重。', en: 'Mind games: occasionally slow-play strong hands by check-calling to balance - making opponents afraid to steal your checks so your check range earns respect.' }
        ]
      },
      {
        id: 'art3-delayed',
        icon: '⏳',
        titleKey: 'lesson_art3_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '延迟持续下注（Delayed C-bet）是进阶玩家的"变速器"：翻牌圈过牌，转牌圈突然下注——当翻牌太潮湿或不适合 C-bet 时，延迟到转牌再施压。', en: 'The delayed C-bet is the advanced player\'s gear shifter: checking the flop and betting the turn instead - for flops too wet or unsuited to C-bet.' },
          { type: 'list', zh: ['翻牌太湿时的选择：双听牌面先过牌，等转牌安全后下注', '翻牌全错过时的选择：K-Q-J 对你范围有利但不适合，转牌 A 或小牌再下注', '延迟下注的信号优势：对手会认为你翻牌过牌是弱，转牌下注更显强', '配合范围平衡：延迟下注频率应与"转牌成牌率"匹配'], en: ['On very wet flops: check first, then bet the turn once it is safer', 'When the flop whiffs: on coordinated boards, delay to a favorable turn card', 'Signal value: opponents read your flop check as weak, making the turn bet stronger', 'Balance: match delayed-bet frequency with your turn improvement rate'] },
          { type: 'p', zh: '延迟下注最佳场景：多人底池中你持中等牌力，翻牌圈过牌控制底池，转牌出现对你有利的牌（高张或同花）后下注，既保护又拿价值。', en: 'Ideal delayed-bet spot: in multiway pots with medium hands, check the flop to control the pot, then bet when a favorable turn lands - protecting and extracting value.' },
          { type: 'tip', zh: '不要过度使用：如果每次都"翻牌过牌、转牌必下"，对手很快看穿。把延迟下注留到牌面变化或对手示弱时。', en: 'Do not overuse: if you always check flop and always bet turn, opponents catch on. Reserve it for board changes or visible weakness.' }
        ]
      },
      {
        id: 'art4-showdown',
        icon: '🛡️',
        titleKey: 'lesson_art4_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '摊牌价值与抓诈唬是翻牌后"防守的艺术"：不是每手牌都要下注——许多中等牌力最好的玩法就是过牌到底，让对手帮你判断胜负。', en: 'Showdown value and hero calling are the art of postflop defense: not every hand needs betting - many medium hands play best by checking down and letting showdown decide.' },
          { type: 'list', zh: ['摊牌价值（SDV）：中等牌力（如 A 高、中对）过牌到底，避免被更差牌反加', '抓诈唬（Hero Call）：河牌用强阻断牌+合理胜率跟注对手的大注', '抓诈唬的条件：对手诈唬比例高 + 你的牌能击败他的诈唬范围', '别为"面子"抓诈唬：错过三次真牌会浪费三次诈唬的收益'], en: ['Showdown value: medium hands (A-high, middle pairs) check down instead of betting into raises', 'Hero call: call big river bets with strong blockers and reasonable equity', 'Hero-call conditions: opponent bluffs often + your hand beats his bluff range', 'Do not hero-call for pride: three missed real hands cancel many bluff catches'] },
          { type: 'p', zh: '摊牌价值 vs 下注价值的判断：如果下注只能被更好的牌跟注，就没有下注价值——这时"过牌争取摊牌"才是 +EV 的选择。', en: 'SDV vs betting value: if your bet only gets called by better, there is no betting value - checking for showdown is the +EV play.' },
          { type: 'tip', zh: '实战检查单：河牌面对大注时问三问——他的范围里诈唬多吗？我的牌能赢他的诈唬吗？跟注会让我错过什么更好的牌吗？', en: 'River checklist before calling a big bet: does his range contain many bluffs? Can my hand beat his bluffs? Does calling keep me from better hands?' }
        ]
      },
      {
        id: 'art5-boardtexture',
        icon: '🌿',
        titleKey: 'lesson_art5_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '牌面结构（Board Texture）是翻牌后的"天气系统"：同样的手牌，在干燥牌面是强牌，在潮湿牌面可能一文不值。学会读牌面 = 学会读所有人的范围。', en: 'Board texture is the weather system of postflop: the same hand is strong on dry boards and worthless on wet ones. Reading the board equals reading everyone\'s ranges.' },
          { type: 'list', zh: ['干燥牌面（彩虹+断连）：如 A-7-2，只有少数牌中牌，顶对+价值极高', '潮湿牌面（连张+同花）：如 8-7-6 双同花，听牌爆炸，需重注保护', '高张牌面：如 K-Q-J，双方范围都强，激进型玩家会疯狂', '配对牌面：如 9-9-3，中暗三条者极少，但"葫芦恐惧"影响决策'], en: ['Dry boards (rainbow, disconnected): like A-7-2 - few hands hit, top pair is gold', 'Wet boards (connected, two-tone): like 8-7-6 - draws everywhere, bet big to protect', 'High-card boards: like K-Q-J - both ranges are strong, aggressive players go wild', 'Paired boards: like 9-9-3 - trips are rare, but "full-house fear" shapes decisions'] },
          { type: 'p', zh: '牌面结构 × 位置 × 范围：翻牌前加注者的范围在 A 高牌面有巨大优势，在低连张牌面优势缩小。下注前先计算"谁的范围更受益于这张牌面"。', en: 'Texture × position × range: the raiser\'s range dominates A-high boards but shrinks on low connected ones. Before betting, compute whose range benefits most from this board.' },
          { type: 'tip', zh: '快速分类法：翻牌三秒内给出结论——这张牌面对谁的什么范围有利？然后据此决定下注/过牌/加注，避免机械式 C-bet。', en: 'Quick taxonomy: within three seconds of the flop, decide who benefits from this board and how - then bet, check, or raise accordingly instead of auto C-betting.' }
        ]
      },
      {
        id: 'art6-river',
        icon: '🌊',
        titleKey: 'lesson_art6_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '河牌是牌局唯一的"终局"：所有信息都已公开，剩下的全是精确的价值提取与诈唬决策。河牌打得好，前面四街的努力才有意义。', en: 'The river is the only ending: all information is public, leaving pure value extraction and bluff decisions. Great river play justifies the four streets before it.' },
          { type: 'list', zh: ['河牌价值下注：你的牌必须是"对手范围前段"才值得下注，薄价值只在对手跟注率高时', '河牌诈唬：选择阻断对手强牌的牌（如持 A 阻断坚果同花），并匹配正确频率', '河牌过牌范围：中等牌一律过牌摊牌，避免被加注', '河牌加注：用坚果+一定比例的诈唬，加注频率通常极低'], en: ['River value bets: only bet when your hand beats the top of his calling range; thin value only vs high call rates', 'River bluffs: pick hands blocking his strong combos (an Ace blocks the nut flush) and match frequency', 'River check range: check down all medium hands rather than value-owning yourself', 'River raises: nutted hands plus a small bluff ratio; raising frequency stays tiny'] },
          { type: 'p', zh: '河牌决策框架：①确定对手范围（他到这街能有什么牌）②你的牌排第几 ③下注/跟注的期望值对比。三步走完再动手。', en: 'River framework: 1) define his range - what can he have by this street 2) where your hand ranks 3) compare EV of bet/call. Walk all three steps before acting.' },
          { type: 'tip', zh: '河牌纪律：大底池河牌决策下，多数玩家高估"自己输了"和"对手诈唬"的概率。记录你的河牌跟注/弃牌是否正确，用数据校准直觉。', en: 'River discipline: in big river spots most players overestimate both their own losses and opponent bluffs. Log your river calls/folds and calibrate intuition with data.' }
        ]
      }
    ]
  },
  // ============================================
  // 第八级：资金与心态
  // ============================================
  {
    id: 'mind',
    level: 'mind',
    icon: '🧘',
    titleKey: 'cur_mind',
    subtitleKey: 'cur_mind_sub',
    lessons: [
      {
        id: 'mind1-brm',
        icon: '🪙',
        titleKey: 'lesson_mind1_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '资金管理（Bankroll Management）是扑克策略教育中最重要的一课：它决定你能否活过下风期。核心原则是"用输得起的虚拟单位游戏，并设好止损线"。', en: 'Bankroll management is the most important lesson in poker strategy education: it decides whether you survive downswings. The core principle is to play with virtual units you can afford and set a stop-loss line. This app uses only virtual scoring units.' },
          { type: 'list', zh: ['级别匹配：只在与你的虚拟积分水平匹配的级别游戏，避免"跳级赌身家"', '止损纪律：单次训练或牌局亏损达设定线（如 20% 虚拟积分）即离桌复盘', '升级标准：虚拟积分增长 30% 以上再考虑升级，回落后降级', '风险分散：不把全部积分投入单一牌局，控制单局投入比例'], en: ['Level matching: play only at stakes matching your virtual bankroll; never jump levels to gamble your bankroll', 'Stop-loss discipline: leave the table when losses hit your line (e.g. 20% of virtual points) and review', 'Moving-up criteria: move up only after growing 30%+, move down on drawdowns', 'Risk spreading: never commit your whole bankroll to one hand - cap per-hand exposure'] },
          { type: 'p', zh: '正确的资金观：资金管理不是"怎么赢更多"，而是"怎么保证长期在场"。下风期是数学必然（长期胜率 55% 也意味着 45% 的手牌输），资金管理让你用虚拟积分安全地熬过它。', en: 'The right mindset: bankroll management is not about winning more but about staying in the game long-term. Downswings are mathematical certainty (even 55% win rate means losing 45% of sessions) - management lets you survive them safely with virtual points.' },
          { type: 'tip', zh: '请牢记：本应用所有计分为虚拟单位，仅用于策略学习。真实资金管理请遵守当地法律法规，并始终只使用你完全输得起的金额。', en: 'Remember: all points in this app are virtual units for strategy learning only. For real bankroll decisions, always follow local laws and only use money you can fully afford to lose.' }
        ]
      },
      {
        id: 'mind2-tilt',
        icon: '🌋',
        titleKey: 'lesson_mind2_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '上头（Tilt）是扑克最大的"隐藏税"：它不是一个事件，而是一个状态——输牌后的冲动、赢牌后的膨胀、无聊后的松懈，都会让你偏离策略。', en: 'Tilt is poker\'s biggest hidden tax: not an event but a state - impulses after losses, inflation after wins, and slackness from boredom all pull you off strategy.' },
          { type: 'list', zh: ['识别前兆：呼吸加快、连续点击、报复性跟注、突然加大下注都是信号', '设触发点：一次"愤怒下注"就强制离桌 10 分钟，冷静后再回', '缩小战场：上头时只打最标准的紧凶策略，禁止任何花式打法', '记录触发源：每次上头后记录原因，一周后你会看到固定模式'], en: ['Spot the signs: faster breathing, rapid tapping, revenge calls, sudden big bets', 'Set tripwires: one "anger bet" forces a 10-minute break before returning', 'Shrink your game: when tilting, play only the standard tight-aggressive style - no fancy moves', 'Log triggers: record why you tilted; after a week you will see recurring patterns'] },
          { type: 'p', zh: '上头心理学：输钱后的大脑寻求"立刻扳回"，于是加倍下注——但加倍下注同时放大了波动。正确做法是回归标准策略，让长期 EV 重新接管。', en: 'Tilt psychology: after a loss the brain demands instant revenge via bigger bets - but bigger bets amplify variance. The correct move is returning to standard strategy and letting long-run EV take over.' },
          { type: 'tip', zh: '防上头工具箱：深呼吸 10 次 / 起身走两圈 / 打开错题记录复盘 / 告诉自己"下一手是全新的"。任何一项都能打断上头循环。', en: 'Anti-tilt toolkit: 10 deep breaths, stand up and walk, open your mistake log to review, tell yourself "next hand is brand new". Any one breaks the tilt loop.' }
        ]
      },
      {
        id: 'mind3-variance',
        icon: '📊',
        titleKey: 'lesson_mind3_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '方差（Variance）是扑克的数学底座：短期结果 ≠ 长期水平。一个策略正确的玩家可能连输十局——理解方差才能不因短期结果而动摇。', en: 'Variance is poker\'s mathematical foundation: short-term results ≠ long-term skill. A correctly playing player can lose ten sessions in a row - understanding variance keeps you from doubting after short-term results.' },
          { type: 'list', zh: ['结果偏差：正确的决策有 40% 概率输，错误的决策也有 15% 概率赢', '下风期的数学：50% 胜率下，连输 10 局概率约 1%；连输 20 局也不罕见', '样本量思维：百手牌的结果没有统计意义，千手牌才有初步参考', '方差放大器：入池越松、加注越大，单局波动越高'], en: ['Result bias: correct decisions lose 40% of the time; wrong ones win 15%', 'Downswing math: at 50% win rate, losing 10 straight happens ~1%; 20 straight is not rare', 'Sample-size thinking: 100 hands are statistically meaningless; 1,000 hands give a first read', 'Variance amplifiers: looser entries and bigger raises increase per-hand swing'] },
          { type: 'p', zh: '用方差看世界：不要用"这局赢没赢"评价决策，用"这个决策在 1000 次重复中是否 +EV"评价。这才是统计学的正确姿势。', en: 'View through variance: never judge a decision by whether this one hand won - judge whether it is +EV over 1,000 repetitions. That is statistical correctness.' },
          { type: 'tip', zh: '记录双轨数据：同时记录"结果"和"决策质量"。几周后你会发现两者几乎不相关——那时你就真正理解了方差。', en: 'Track two rails: record both results and decision quality. Within weeks you will see they barely correlate - the moment you truly understand variance.' }
        ]
      },
      {
        id: 'mind4-discipline',
        icon: '📋',
        titleKey: 'lesson_mind4_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '纪律是策略的载体：再好的 GTO 策略，执行不稳定就等于没有策略。职业玩家与业余玩家的分界线，往往就是纪律。', en: 'Discipline carries strategy: the best GTO plan without consistent execution is no plan at all. The line between pro and amateur is often discipline itself.' },
          { type: 'list', zh: ['固定流程：每天固定时段学习+训练，形成习惯而非冲动', '决策清单：复杂决策前走检查单（范围？位置？尺度？），减少直觉偏差', '少即是多：一次专注提升一个点（如这周只练 C-bet），胜过十项浅尝', '诚实复盘：输的牌局比赢的更有价值，强迫自己看完每一手错牌'], en: ['Fixed routine: study and train at the same time daily - habit beats impulse', 'Decision checklists: walk the checklist (range? position? sizing?) before complex spots to cut bias', 'Less is more: improve one thing at a time (this week: C-bets only) instead of ten shallow tries', 'Honest review: losing hands teach more - force yourself to review every mistake'] },
          { type: 'p', zh: '习惯的力量：策略学习是"反直觉"的，只有通过重复练习才能内化。每天 15 分钟错题回顾，比周末突击 3 小时有效得多。', en: 'The power of habit: strategy is counterintuitive and only internalizes through repetition. Fifteen minutes of daily mistake review beats a three-hour weekend cram.' },
          { type: 'tip', zh: '周目标模板：本周目标→每天 15 分钟训练→记录错题→周日复盘一次→下周针对弱点训练。坚持四周，进步肉眼可见。', en: 'Weekly template: set a goal → 15 minutes daily training → log mistakes → weekly review → drill weaknesses next week. Four weeks of this shows visible progress.' }
        ]
      },
      {
        id: 'mind5-focus',
        icon: '⏱️',
        titleKey: 'lesson_mind5_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '专注与精力是扑克的上限：疲劳时决策质量下降 30% 以上。职业选手管理的是"决策能量"而不是"玩得时间"。', en: 'Focus and energy cap your game: tired players drop decision quality by 30%+. Pros manage decision energy, not playing time.' },
          { type: 'list', zh: ['一次一桌：多桌会稀释注意力，训练阶段坚持单桌高质量', '定时休息：每 45-60 分钟休息 5 分钟，补充水分、远眺放松', '识别疲劳信号：频繁误点、反复看同一手、决策变慢即应停止', '睡眠是策略：睡眠不足时的大脑与"轻微上头"无异'], en: ['One table at a time: multi-tabling dilutes focus - train single-table at full quality', 'Scheduled breaks: rest 5 minutes every 45-60 - hydrate and look into the distance', 'Fatigue signals: frequent mis-taps, re-reading the same hand, slower decisions - stop', 'Sleep is strategy: a sleep-deprived brain plays like it is mildly tilting'] },
          { type: 'p', zh: '精力预算：每场高质量训练约消耗 1-2 小时的"决策精力"。超过预算，做再多练习只是机械操作，还巩固了坏习惯。', en: 'Energy budget: one quality training session consumes 1-2 hours of decision energy. Past that, extra practice is mechanical and even rehearses bad habits.' },
          { type: 'tip', zh: '环境优化：安静空间、手机静音、固定姿势。训练前 5 分钟清空杂念（深呼吸或简单冥想），进入"决策模式"。', en: 'Environment setup: quiet space, silent phone, fixed posture. Spend 5 minutes clearing your mind before training - enter decision mode.' }
        ]
      },
      {
        id: 'mind6-review',
        icon: '📝',
        titleKey: 'lesson_mind6_title',
        duration: '10min',
        blocks: [
          { type: 'p', zh: '复盘（Hand Review）是把经验变成能力的关键：赢的手牌看"是否打满价值"，输的手牌看"是运气差还是决策错"。', en: 'Hand review turns experience into skill: winning hands - did you extract full value? Losing hands - bad luck or bad decision?' },
          { type: 'list', zh: ['三问复盘：这手的最佳玩法是什么？我的差距在哪？下次如何改进？', '区分运气与决策：结论的 80% 来自决策，运气只解释剩余部分', '重点回看：只深挖 3-5 手关键牌，好过流水账式看完所有牌', '用错题记录：本应用自动保存错题，每周回顾一次胜率变化'], en: ['Three-question review: what was the best line? Where was my gap? How to improve next time?', 'Separate luck from decisions: 80% of conclusions come from decisions, luck explains the rest', 'Depth over volume: deep-dive 3-5 key hands instead of skimming everything', 'Use the mistake log: this app saves mistakes automatically - review win rate weekly'] },
          { type: 'p', zh: '复盘的输出必须是"可执行结论"：不是"下次注意"，而是"下次在 K-7-2 干燥面 100% C-bet"。把模糊反思变成具体规则。', en: 'Review output must be executable: not "be careful next time" but "always C-bet K-7-2 dry boards". Turn vague reflections into concrete rules.' },
          { type: 'tip', zh: '周复盘模板：统计本周错题类型→找出 Top3 高频错误→下周训练针对这三类→周末检验是否改善。持续迭代，弱点越来越少。', en: 'Weekly template: count mistake types → find top-3 frequent errors → drill those three next week → verify improvement on the weekend. Iterate until weaknesses shrink.' }
        ]
      },
      {
        id: 'mind7-growth',
        icon: '🚀',
        titleKey: 'lesson_mind7_title',
        duration: '8min',
        blocks: [
          { type: 'p', zh: '长期成长路径：从入门到高手不是直线，而是"学—练—错—改"的螺旋。本课程体系就是为你铺设的完整路线图。', en: 'The long-term growth path from beginner to expert is not linear - it is a spiral of learn, practice, err, adjust. This curriculum is your complete roadmap.' },
          { type: 'list', zh: ['阶段一（基础）：掌握术语、牌型、位置与赔率——本应用初级课程', '阶段二（技术）：精通 C-bet、过牌加注、牌面阅读——中级到翻牌后艺术', '阶段三（概念）：GTO、范围、EV、混合策略——高级与专家课程', '阶段四（实战）：风格识别、心理博弈、资金心态——风格对抗与心态课程'], en: ['Stage 1 (Foundations): terms, rankings, position, odds - the beginner courses', 'Stage 2 (Technique): master C-bets, check-raises, board reading - intermediate to postflop artistry', 'Stage 3 (Concepts): GTO, ranges, EV, mixed strategy - advanced and expert courses', 'Stage 4 (Table): style reads, psychology, bankroll mindset - style combat and mental game'] },
          { type: 'p', zh: '成长的瓶颈往往不在知识而在执行：每学完一个阶段，回到训练模式实战验证，用错题记录校准，形成"学习闭环"。', en: 'The bottleneck is rarely knowledge but execution: after each stage, verify in practice mode and calibrate with the mistake log - closing the learning loop.' },
          { type: 'tip', zh: '最后提醒：扑克是策略游戏，本应用用于纯策略教学，所有计分为虚拟单位。享受学习的乐趣，保持理性，远离赌博。祝你牌技精进！', en: 'Final note: poker is a strategy game; this app is for pure strategy education with virtual scoring units. Enjoy learning, stay rational, and stay away from gambling. Good luck at the tables!' }
        ]
      }
    ]
  }
];

module.exports = {
  curriculum: curriculum,
  getLevel: function (levelId) {
    for (var i = 0; i < curriculum.length; i++) {
      if (curriculum[i].id === levelId) return curriculum[i];
    }
    return null;
  },
  getLesson: function (levelId, lessonId) {
    var level = this.getLevel(levelId);
    if (!level) return null;
    for (var i = 0; i < level.lessons.length; i++) {
      if (level.lessons[i].id === lessonId) return level.lessons[i];
    }
    return null;
  }
};
