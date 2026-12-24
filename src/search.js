const createSearch = (articles) => {
  const categories = new Map();
  for (const article of articles) {
    for (const name of [article.kind, article.focus, ...article.methods]) {
      if (!categories.has(name)) categories.set(name, new Map());
      categories.get(name).set(article.id, 100);
    }
  }
  const normalize = (text) =>
    text
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, '');
  const synonyms = [
    ['哈迪斯', '黑帝斯', 'hades'],
    ['肉鸽', '肉格', 'roguelike', 'roguelite'],
    ['艾尔登法环', '老头环', '法环', 'eldenring'],
    ['极乐迪斯科', 'discoelysium'],
    ['星际拓荒', 'outerwilds', '星际拓荒者'],
    ['风之旅人', 'journey'],
    ['巫师3', '巫师三', 'witcher3'],
    ['环境叙事', '空间叙事', '场景叙事', 'environmentalstorytelling'],
    ['玩家能动性', '玩家自主性', 'playeragency', '掌控感'],
    ['信息缺口', '信息差距', 'informationgap'],
    ['叙事失调', '玩法与叙事失调', '玩法叙事失调', '游戏叙事失调', 'ludonarrativedissonance'],
    ['非线性叙事', '非线性故事', 'nonlinearnarrative'],
    ['拟社会关系', '准社会关系', '类社会关系', 'parasocialrelationship', 'parasocialrelationships'],
    ['动物森友会', '动森', '动物之森', 'animalcrossing'],
    ['生化奇兵', 'bioshock'],
    ['质量效应', 'masseffect'],
    ['façade', 'facade'],
    ['动态对话', '动态台词'],
    ['分支叙事', '分支剧情', '多分支', '分支故事', 'branchingnarrative'],
    ['控制成本', '降本', '节省预算', '降低成本', '开发成本', '制作成本'],
    ['探索', '探险'],
    ['死亡', '死掉', '阵亡', '反复死'],
    ['重复游玩', '反复游玩', '多周目'],
    ['角色', '人物'],
    ['情绪', '情感'],
    ['支线任务', '支线', '副任务'],
    ['剧情', '故事'],
    ['战斗', '打怪', '战斗中'],
    ['对话', '对白'],
    ['线索', '提示'],
    ['碎片化', '碎片式'],
  ];
  const related = {
    好奇心: ['探索', '玩家动机'],
    失败: ['死亡', '重复游玩'],
    重复: ['死亡反馈', '重复游玩'],
    分支: ['汇流', '选择'],
    累: ['重复游玩'],
    感情: ['共情', '情感价值'],
    npc: ['角色设计', '动态对话'],
    选项: ['选择', '分支叙事'],
    复杂度: ['开发成本'],
    兴趣: ['动机', '好奇心'],
    沉浸感: ['环境叙事', '情绪与体验'],
  };
  const alias = new Map(synonyms.flatMap((group) => group.map((term) => [term, group])));
  const dictionary = new Set([
    ...alias.keys(),
    ...Object.keys(related),
    '选择',
    '玩家',
    '反馈',
    '战斗',
    '引导',
    '玩法',
    '叙事',
    '成本',
    '节奏',
    '平衡',
    '设计',
    '降低',
    '保持',
    '动机',
    '任务',
    '体验',
    '世界观',
    '线索',
    '失败',
    '影响',
    '技能',
    '系统',
    '记忆',
    '游戏',
    '剧情',
    '表达',
    '内容',
    '死亡',
    '角色',
    '分支',
    '旁白',
    '语音',
    '如何',
    '怎样',
    '怎么',
    '为什么',
    '什么',
    '一个',
    '之后',
    '仍然',
    '才能',
    '让',
    '可以',
    '更加',
    '能够',
    '的',
    '有',
    '了',
    '对',
    '吗',
    '在',
    '不',
    '中',
    '和',
    '到',
    '与',
    '去',
  ]);
  const ignore = new Set(
    '如何 怎样 怎么 为什么 什么 一个 之后 仍然 才能 让 可以 更加 能够 的 有 了 对 吗 在 不 中 和 到 与 去 游戏'.split(
      ' ',
    ),
  );
  const index = articles.map((a) => {
    const fields = [
      [80, [a.title]],
      [90, [a.game, a.english, a.term].filter(Boolean)],
      [85, a.questions],
      [70, [a.focus, ...a.methods, a.kind, ...a.topics, ...a.tags, ...a.genres, a.source, String(a.year), a.format].filter(Boolean)],
      [50, [a.summary]],
      [30, [document.querySelector('#read-' + a.id + ' .prose').textContent]],
    ].map(([weight, items]) => [weight, items.map(normalize)]);
    const keys = [...fields[1][1], ...fields[3][1]];
    keys.forEach((word) => dictionary.add(word));
    return { id: a.id, fields, keys };
  });
  const words = [...dictionary].filter(Boolean).sort((a, b) => b.length - a.length);
  function split(text) {
    const terms = new Set();
    const known = (word) => text.startsWith(word);
    while (text && terms.size < 22) {
      let term = words.find(known);
      if (term) text = text.slice(term.length);
      else {
        term = '';
        do {
          term += text[0];
          text = text.slice(1);
        } while (text && !words.some(known));
      }
      if (!ignore.has(term)) terms.add(term);
    }
    return [...terms];
  }
  function almost(a, b) {
    if (Math.min(a.length, b.length) < 3 || Math.abs(a.length - b.length) > 1) return false;
    if (a.length > b.length) return almost(b, a);
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + Number(a.length === b.length)) === b.slice(i + 1);
  }
  function score(term, { fields, keys }) {
    const variants = alias.get(term) || [term];
    const hints = related[term] || [];
    let best = 0;
    for (const [weight, values] of fields) {
      if (values.some((v) => v.includes(term))) best = Math.max(best, weight);
      if (values.some((v) => variants.some((t) => v.includes(t))))
        best = Math.max(best, Math.min(60, weight));
      if (values.some((v) => hints.some((t) => v.includes(t))))
        best = Math.max(best, Math.min(28, weight));
    }
    if (!best && keys.some((key) => almost(term, key))) best = 20;
    return best;
  }
  return (query) => {
    const whole = normalize(query.slice(0, 180));
    const category = categories.get(whole);
    if (category) return category;
    const parts = whole ? split(whole) : [];
    const scores = index.map((entry) => {
      if (!whole) return [entry.id, 0];
      if (entry.fields[0][1][0] === whole) return [entry.id, 1000];
      const direct = score(whole, entry);
      const hits = parts.map((t) => score(t, entry)).filter(Boolean);
      const coverage = hits.length / Math.max(parts.length, 1);
      const relevance = (hits.reduce((x, y) => x + y, 0) * coverage) / Math.max(1, parts.length);
      return [entry.id, Math.max(direct, relevance) + (direct >= 80 ? 12 : 0)];
    });
    // A generic word such as “设计” should not crowd out a precise question match.
    const threshold = Math.max(...scores.map(([, points]) => points)) * (parts.length > 1 ? 0.4 : 0.18);
    return new Map(scores.filter(([, points]) => points >= threshold));
  };
};
