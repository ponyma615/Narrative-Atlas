export const designFocuses = ['玩法反馈', '角色塑造', '线索设计', '分支设计'] as const;
export const methods = [
  '分支与汇流', '日志与提示', '场景与物件', '对白与旁白', '状态追踪', '机制反馈',
] as const;
export const articleKinds = ['案例拆解', '叙事理论', '实践方法'] as const;

export const subjects = [
  '探索引导',
  '世界观设计',
  '角色设计',
  '剧情设计',
  '任务设计',
  '对话与文本',
  '环境叙事',
  '系统叙事',
  '情绪与体验',
  '叙事制作',
] as const;
export const collections = [
  {
    title: '一条线索如何改变判断？',
    intro: '从好奇心到推断，看一条线索怎样让人愿意追下去，又怎样改变他原来的猜想。',
    ids: ['wilds', 'curiosity', 'elden', 'home', 'witcher'],
  },
  {
    title: '当系统开始讲故事',
    intro: '死亡、等待和拾取武器，哪些经历会被记住？游戏规则也可能和故事各说各话吗？',
    ids: ['hades', 'repetition', 'dissonance', 'journey', 'bastion'],
  },
  {
    title: '选择的分量',
    cover: 'stanley',
    intro: '从玩家能动性谈起，看旁白改口、技能检定和旅途重逢怎样让人察觉自己的影响。',
    ids: ['agency', 'stanley', 'disco', 'days'],
  },
  {
    title: '故事的顺序与节奏',
    cover: 'bastion',
    intro: '从交换两场戏的顺序到打断一句话，看编剧怎样给玩家的介入留出空间。',
    ids: ['nonlinear', 'pacing', 'bastion', 'days'],
  },
  {
    title: '我们怎样认识一个角色？',
    cover: 'home',
    intro: '从邻居的问候、家里的旧物和同伴的等待，看玩家怎样对一个角色产生牵挂。',
    ids: ['parasocial', 'home', 'journey'],
  },
  {
    title: '涌现叙事与动态角色',
    cover: 'shadowwar',
    intro: '从接受狼化的猎人、死里逃生的宿敌和一位谋反的叔叔，看玩家的选择怎么改变角色的经历。',
    ids: ['wildermyth', 'shadowwar', 'emergence'],
  },
];
