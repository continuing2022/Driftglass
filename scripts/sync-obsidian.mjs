import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const vaultArg = process.argv[2] === '--vault' ? process.argv[3] : undefined;
const vault = vaultArg || process.env.OBSIDIAN_VAULT_DIR;
const OBSIDIAN_DIR = vault ? path.resolve(vault) : null;
const OUTPUT_FILE = path.join(PROJECT_ROOT, 'src/data/generatedCards.ts');
const OUTPUT_BODIES = path.join(PROJECT_ROOT, 'src/data/generatedCardContent.json');

// Skip interview-company specific files & raw drawings to protect privacy
const SKIP_DIR_NAMES = new Set(['面试', '图片', '.obsidian']);
const SKIP_FILE_PATTERNS = [
  /\.excalidraw\.md$/i,
  /^测试\.md$/i,
  /^Q&A/i,
  /^A&Q/i,
  /^笔试\.md$/i,
  /^知识点\.md$/i,
  /数据存储\s*1\.md$/i,
];

// Map Obsidian subfolder names to clean domain categories
function mapCategory(relDir) {
  const top = relDir.split(path.sep)[0] || '';
  if (top === 'agent') return 'agent';
  if (top === 'react' || top === '三侠客' || top === '前端优化' || top === '浏览器') return 'frontend';
  if (top === '微购' || top === '工作难点' || top === '场景题') return 'engineering';
  if (top === '手撕源码' || top === '算法' || top === '包管理工具') return 'architecture';
  return 'frontend';
}

function sanitizeText(text) {
  return text
    .replace(/广州嘉为科技/g, '某头部研发运维企业')
    .replace(/嘉为科技/g, '企业级运维平台')
    .replace(/微购/g, '移动端混合容器')
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[邮箱已移除]')
    .replace(/(?:\/Users\/|\/home\/)[^\s/`]+\//g, '~/');
}

function walkMarkdownFiles(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIR_NAMES.has(entry.name)) continue;
      walkMarkdownFiles(fullPath, fileList);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      if (SKIP_FILE_PATTERNS.some((re) => re.test(entry.name))) continue;
      fileList.push(fullPath);
    }
  }
  return fileList;
}

function stripNoteMetadata(raw) {
  return raw
    .replace(/^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, '')
    .replace(/%%\s*knowledge-graph:auto:start\s*%%[\s\S]*?%%\s*knowledge-graph:auto:end\s*%%/g, '')
    .replace(/%%[\s\S]*?%%|<!--[\s\S]*?-->/g, '')
    .replace(/!\[\[[^\]]+\]\]/g, '')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '');
}

function extractWikiLinks(markdown) {
  const wikiLink = /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g;
  const links = new Set();
  const prose = markdown
    .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[ \t]*$/gm, '')
    .replace(/`[^`\n]+`/g, '');
  for (const match of prose.matchAll(wikiLink)) {
    const target = match[1].trim().replace(/\.md$/i, '');
    const name = path.basename(target);
    if (name && name !== '知识图谱总览' && !name.endsWith('地图')) links.add(target);
  }
  return [...links];
}

function cleanMarkdownBody(markdown) {
  const cleaned = markdown
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '**$2**')
    .replace(/\[\[([^\]]+)\]\]/g, (_, target) => `**${path.basename(target)}**`)
    .trim();
  return sanitizeText(cleaned);
}

function extractSummary(cleanedMd) {
  const lines = cleanedMd
    .split('\n')
    .map((l) => l.trim())
    .filter(
      (l) =>
        l.length > 0 &&
        !l.startsWith('#') &&
        !l.startsWith('```') &&
        !l.startsWith('---') &&
        !l.startsWith('|') &&
        !l.startsWith('![')
    );
  const joined = lines
    .slice(0, 3)
    .join(' ')
    // Convert markdown links [label](url) -> label
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`>-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return joined.slice(0, 88) + (joined.length > 88 ? '…' : '');
}

// Deterministic pseudo-random helper so regeneration stays stable
function seededRand(seed) {
  let x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function readLegacyIds() {
  if (!fs.existsSync(OUTPUT_FILE)) return new Map();
  const source = fs.readFileSync(OUTPUT_FILE, 'utf-8');
  const start = source.indexOf(' = [');
  if (start < 0) throw new Error('无法读取现有卡片 ID，已保留原输出。');
  const list = JSON.parse(source.slice(start + 3).trim().replace(/;$/, ''));
  const byTitle = new Map();
  for (const card of list) {
    if (/^obs-\d+$/.test(card.id)) {
      byTitle.set(card.title, byTitle.has(card.title) ? null : card.id);
    }
  }
  return byTitle;
}

function main() {
  if (!OBSIDIAN_DIR) {
    console.log('[sync:obsidian] 未指定发布目录，保留现有笔记。可用 --vault <目录> 或 OBSIDIAN_VAULT_DIR。');
    if (!fs.existsSync(OUTPUT_FILE) || !fs.existsSync(OUTPUT_BODIES)) process.exitCode = 1;
    return;
  }
  if (!fs.existsSync(OBSIDIAN_DIR) || !fs.statSync(OBSIDIAN_DIR).isDirectory()) {
    throw new Error('指定的 Obsidian 发布目录不可用，已保留原输出。');
  }

  const allFiles = walkMarkdownFiles(OBSIDIAN_DIR);
  const parsedNotes = [];

  for (const filePath of allFiles) {
    const raw = fs.readFileSync(filePath, 'utf-8');
    if (raw.includes('excalidraw-plugin:') || raw.includes('Switch to EXCALIDRAW')) continue;
    const stat = fs.statSync(filePath);
    const relFromRoot = path.relative(OBSIDIAN_DIR, filePath);
    const relDir = path.dirname(relFromRoot);
    const rawBaseName = path.basename(filePath, '.md');
    const title = sanitizeText(
      rawBaseName
        .replace(/^💫\s*/, '')
        .replace(/^\d+\s*[.、-]\s*/, '')
        .trim()
    );
    const markdown = stripNoteMetadata(raw);
    const wikiTargets = extractWikiLinks(markdown);
    const content = cleanMarkdownBody(markdown);
    const summary = extractSummary(content);
    if (!summary || summary.length < 10) continue;

    const category = mapCategory(relDir);
    const subTag = sanitizeText(relDir.split(path.sep).pop() || '笔记');

    parsedNotes.push({
      rawBaseName,
      relativePath: relFromRoot.split(path.sep).join('/'),
      title,
      summary,
      content,
      category,
      tags: Array.from(new Set([subTag, category === 'agent' ? 'AI Agent' : category === 'engineering' ? '实战排障' : '核心原理'])),
      wikiTargets,
      mtimeMs: stat.mtimeMs,
      length: content.length,
    });
  }

  // Sort by richness + recency and pick up to 38 highest-signal Obsidian notes
  parsedNotes.sort((a, b) => {
    const scoreA = Math.min(a.length, 2500) * 0.6 + (a.wikiTargets.length * 180) + (a.category === 'agent' ? 450 : 0);
    const scoreB = Math.min(b.length, 2500) * 0.6 + (b.wikiTargets.length * 180) + (b.category === 'agent' ? 450 : 0);
    return scoreB - scoreA || (a.relativePath < b.relativePath ? -1 : 1);
  });

  const selected = parsedNotes.slice(0, 38);
  if (!selected.length) throw new Error('没有可发布的笔记，已保留原输出。');
  const legacyIds = readLegacyIds();
  const titleCount = new Map();
  for (const note of parsedNotes) titleCount.set(note.title, (titleCount.get(note.title) ?? 0) + 1);

  const idByPath = new Map();
  const idByName = new Map();
  for (const note of selected) {
    const legacyId = titleCount.get(note.title) === 1 ? legacyIds.get(note.title) : undefined;
    const hash = createHash('sha256').update(note.relativePath).digest('hex').slice(0, 20);
    const id = legacyId || `obs-${hash}`;
    idByPath.set(note.relativePath.replace(/\.md$/i, ''), id);
    for (const name of new Set([note.rawBaseName, note.title])) {
      idByName.set(name, idByName.has(name) ? null : id);
    }
  }

  const obsidianCards = selected.map((n, idx) => {
    const id = idByPath.get(n.relativePath.replace(/\.md$/i, ''));
    const r1 = seededRand(idx + 11);
    const r2 = seededRand(idx + 97);
    const r3 = seededRand(idx + 211);

    const depth = r2 < 0.28 ? -1 : r2 < 0.72 ? 0 : 1;

    // Distribute organically across a 2400 x 1550 spatial field centered at (0, 0)
    const angle = idx * 2.399963 + (r1 - 0.5) * 0.45; // golden angle spiral + jitter
    const radiusX = 160 + Math.sqrt(idx / selected.length) * 980 + (r2 - 0.5) * 180;
    const radiusY = 110 + Math.sqrt(idx / selected.length) * 620 + (r3 - 0.5) * 140;
    const x = Math.round(Math.cos(angle) * radiusX);
    const y = Math.round(Math.sin(angle) * radiusY);

    const relatedIds = [...new Set(n.wikiTargets
      .map((target) => idByPath.get(target) ?? idByName.get(path.basename(target)))
      .filter((targetId) => targetId && targetId !== id))];

    return {
      id,
      title: n.title,
      summary: n.summary,
      content: n.content,
      category: n.category,
      depth,
      x,
      y,
      tags: n.tags,
      relatedIds,
      updatedAt: new Date(n.mtimeMs).toISOString().slice(0, 10),
      source: 'obsidian',
      featuredSeed: idx < 5,
    };
  });

  // Ensure mutual bidirectional links so hovering either card illuminates the connection!
  const byId = new Map(obsidianCards.map((c) => [c.id, c]));
  for (const card of obsidianCards) {
    for (const relId of card.relatedIds) {
      const target = byId.get(relId);
      if (target && !target.relatedIds.includes(card.id)) {
        target.relatedIds.push(card.id);
      }
    }
  }

  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
  const metadata = obsidianCards.map(({ content, ...card }) => card);
  const bodies = Object.fromEntries(obsidianCards.map(({ id, content }) => [id, content]));
  const fileContent = `// AUTO-GENERATED by scripts/sync-obsidian.mjs
import type { SpaceCard } from '../types/space';

export const OBSIDIAN_SEED_CARDS: SpaceCard[] = ${JSON.stringify(metadata, null, 2)};
`;
  const files = [
    [OUTPUT_FILE, fileContent],
    [OUTPUT_BODIES, JSON.stringify(bodies, null, 2) + '\n'],
  ];
  const pending = files.map(([filename, data]) => [`${filename}.${process.pid}.tmp`, filename, data]);
  try {
    for (const [temp, , data] of pending) fs.writeFileSync(temp, data, { flag: 'wx' });
    for (const [temp, filename] of pending) fs.renameSync(temp, filename);
  } finally {
    for (const [temp] of pending) fs.rmSync(temp, { force: true });
  }
  console.log(`[sync:obsidian] 已生成 ${obsidianCards.length} 篇笔记及双链。发布前请检查生成内容。`);
}

main();
