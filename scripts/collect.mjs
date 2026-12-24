import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { readFile, writeFile, mkdir, readdir, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const folder = resolve(root, 'review');
const queue = resolve(folder, 'candidates.json');
const feeds = [
  ['inkle', 'https://www.inklestudios.com/feed.xml'],
  ['Xbox Wire', 'https://news.xbox.com/en-us/feed/'],
  ['PlayStation Blog', 'https://blog.playstation.com/feed/'],
];
const rules = [
  ['剧情设计', /\bstor(?:y|ies|ytelling)\b|narrative|storyline|plot twists?|branching|叙事|剧情/i],
  ['环境叙事', /environmental storytelling|level design|空间叙事/i],
  ['世界观设计', /world[- ]?building|\blore\b|世界观/i],
  ['角色设计', /character (design|development|arc)|character-driven|protagonist|角色设计/i],
  ['任务设计', /quest design|side quest|mission design|任务设计/i],
  ['对话与文本', /dialogue|game writing|voice acting|scriptwriting|对白/i],
  ['系统叙事', /emergent|procedural narrative|player agency|interactive fiction/i],
  ['叙事制作', /writers.room|locali[sz]ation|narrative tools|\bink scripting/i],
];
const parser = new XMLParser({ ignoreAttributes: false, parseTagValue: false, processEntities: false });
function clean(value) {
  const text = typeof value === 'string' ? value : value?.['#text'] || '';
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#8217;|&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}
function canonical(value) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol)) throw Error('链接协议不支持');
  url.hash = '';
  for (const key of [...url.searchParams.keys()])
    if (/^(utm_|fbclid|gclid)/i.test(key)) url.searchParams.delete(key);
  return url.href.replace(/\/$/, '');
}
async function collect([source, feed]) {
  const response = await fetch(feed, { signal: AbortSignal.timeout(18000) });
  if (!response.ok) throw Error('HTTP ' + response.status);
  const xml = await response.text();
  if (XMLValidator.validate(xml) !== true) throw Error('RSS 格式异常');
  const items = parser.parse(xml).rss?.channel?.item;
  if (!items) throw Error('未找到条目');
  const selected = [];
  for (const item of [items].flat()) {
    const title = clean(item.title);
    if (!title || !item.link) continue;
    const text = title + ' ' + clean(item.description).slice(0, 700);
    const topics = rules.filter(([, rule]) => rule.test(text)).map(([topic]) => topic);
    if (!topics.length) continue;
    const url = canonical(new URL(clean(item.link), feed));
    const byline = clean(item['dc:creator'] || item.author);
    selected.push({
      title,
      url,
      source,
      byline,
      published: clean(item.pubDate),
      topics,
      status: '待审核',
    });
  }
  return selected;
}
await mkdir(folder, { recursive: true });
let candidates = [];
try {
  candidates = JSON.parse(await readFile(queue, 'utf8'));
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
const urls = new Set();
for (const file of await readdir(resolve(root, 'src/articles'))) {
  if (!file.endsWith('.mdx')) continue;
  const text = await readFile(resolve(root, 'src/articles', file), 'utf8');
  for (const link of text.match(/https?:\/\/[^\s"')\]]+/g) || []) urls.add(canonical(link));
}
const normalize = (title) =>
  title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
const titles = new Set();
for (const item of candidates) {
  item.title = clean(item.title);
  titles.add(normalize(item.title));
  if (urls.has(item.url)) item.status = '已收录';
  urls.add(item.url);
}
const results = await Promise.allSettled(feeds.map(collect));
let added = 0;
for (const [i, result] of results.entries()) {
  if (result.status === 'rejected') {
    console.warn(feeds[i][0], result.reason.message);
    continue;
  }
  console.log(feeds[i][0], result.value.length, '条候选');
  for (const item of result.value) {
    const name = normalize(item.title);
    if (urls.has(item.url) || titles.has(name)) continue;
    titles.add(name);
    urls.add(item.url);
    candidates.push(item);
    added++;
  }
}
if (results.every((r) => r.status === 'rejected')) throw Error('本次来源均无法连接，保留上次清单。');
const temp = queue + '.' + process.pid;
await writeFile(temp, JSON.stringify(candidates, null, 2) + '\n');
await rename(temp, queue);
console.log('新增', added, '条，待审核', candidates.filter((a) => a.status === '待审核').length, '条。');
