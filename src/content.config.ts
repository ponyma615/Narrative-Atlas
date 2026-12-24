import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { articleKinds, designFocuses, methods, subjects } from './library';

const distinct = (values: string[]) => new Set(values).size === values.length;

const articles = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/articles' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    game: z.string().min(1).optional(),
    english: z.string().min(1).optional(),
    genres: z.array(z.string()).default([]),
    term: z.string().min(1).optional(),
    kind: z.enum(articleKinds),
    focus: z.enum(designFocuses),
    methods: z.array(z.enum(methods)).refine(distinct, '叙事手段重复').default([]),
    format: z.enum(['原始资料精读', '多源综合']).optional(),
    topics: z.array(z.enum(subjects)).min(1),
    tags: z.array(z.string()),
    questions: z.array(z.string()),
    source: z.string(),
    year: z.number().int(),
    date: z.string().date(),
    order: z.number(),
    steam: z.number().positive().optional(),
    position: z.string().default('50%'),
    featured: z.number().optional(),
    headline: z.array(z.string()).optional(),
    refs: z.array(z.object({ name: z.string(), url: z.string().url() })).min(1),
  }).refine(
    (a) => a.game
      ? a.english && a.steam && a.genres.length > 0
      : a.kind === '叙事理论' && a.term && !a.english && !a.steam && !a.genres.length && !a.featured,
    { message: '请填写完整的游戏资料，或为独立理论稿填写英文概念 term 并省略游戏和精选字段。' },
  ),
});
export const collections = { articles };
