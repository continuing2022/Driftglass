import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const OBSIDIAN_DIR = '/Users/mac/commonSource/obsidian/🎯面试题';
const OUTPUT_FILE = path.join(PROJECT_ROOT, 'src/data/generatedCards.ts');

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
    .replace(/微购/g, '移动端混合容器');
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

function extractWikiLinks(raw) {
  const links = new Set();
  const regex = /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g;
  let match;
  while ((match = regex.exec(raw)) !== null) {
    const targetPath = match[1].trim();
    const base = path.basename(targetPath, '.md').trim();
    if (base && base !== '知识图谱总览' && !base.endsWith('地图')) {
      links.add(base);
    }
  }
  return [...links];
}

function cleanMarkdownBody(raw) {
  let cleaned = raw
    // Remove auto-generated knowledge-graph block at footer
    .replace(/%%\s*knowledge-graph:auto:start\s*%%[\s\S]*?%%\s*knowledge-graph:auto:end\s*%%/g, '')
    // Remove embedded local obsidian images ![[...]]
    .replace(/!\[\[[^\]]+\]\]/g, '')
    // Replace [[target|label]] with **label**
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '**$2**')
    // Replace [[target]] with **target**
    .replace(/\[\[([^\]]+)\]\]/g, (_, p1) => `**${path.basename(p1)}**`)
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
        !l.startsWith('|')
    );
  const joined = lines
    .slice(0, 3)
    .join(' ')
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

function main() {
  if (!fs.existsSync(OBSIDIAN_DIR)) {
    if (fs.existsSync(OUTPUT_FILE)) {
      console.log('[sync:obsidian] Vault not found locally, keeping existing generatedCards.ts');
      return;
    }
    console.warn('[sync:obsidian] Vault not found and no generatedCards.ts present.');
    return;
  }

  const allFiles = walkMarkdownFiles(OBSIDIAN_DIR);
  const parsedNotes = [];

  for (const filePath of allFiles) {
    const raw = fs.readFileSync(filePath, 'utf-8');
    if (raw.trim().length < 45) continue; // skip empty/stub files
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
    const wikiTargets = extractWikiLinks(raw);
    const content = cleanMarkdownBody(raw);
    const summary = extractSummary(content);
    if (!summary || summary.length < 10) continue;

    const category = mapCategory(relDir);
    const subTag = sanitizeText(relDir.split(path.sep).pop() || '笔记');

    parsedNotes.push({
      rawBaseName,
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
    return scoreB - scoreA;
  });

  const selected = parsedNotes.slice(0, 38);
  const nameToId = new Map();
  selected.forEach((n, idx) => {
    const id = `obs-${idx + 1}`;
    nameToId.set(n.rawBaseName, id);
    nameToId.set(n.title, id);
  });

  const obsidianCards = selected.map((n, idx) => {
    const id = `obs-${idx + 1}`;
    const r1 = seededRand(idx + 11);
    const r2 = seededRand(idx + 97);
    const r3 = seededRand(idx + 211);

    // ~26% of shorter-title Obsidian cards become sleek vertical glass strips (honoring user's wireframe!)
    const orientation = n.title.length <= 15 && r1 < 0.30 ? 'vertical' : 'horizontal';
    const depth = r2 < 0.28 ? -1 : r2 < 0.72 ? 0 : 1;

    // Distribute organically across a 2400 x 1550 spatial field centered at (0, 0)
    const angle = idx * 2.399963 + (r1 - 0.5) * 0.45; // golden angle spiral + jitter
    const radiusX = 160 + Math.sqrt(idx / selected.length) * 980 + (r2 - 0.5) * 180;
    const radiusY = 110 + Math.sqrt(idx / selected.length) * 620 + (r3 - 0.5) * 140;
    const x = Math.round(Math.cos(angle) * radiusX);
    const y = Math.round(Math.sin(angle) * radiusY);

    const relatedIds = n.wikiTargets
      .map((target) => nameToId.get(target))
      .filter((tid) => Boolean(tid) && tid !== id);

    return {
      id,
      title: n.title,
      summary: n.summary,
      content: n.content,
      category: n.category,
      orientation,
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
  const fileContent = `// AUTO-GENERATED by scripts/sync-obsidian.mjs from Obsidian vault (privacy-sanitized)
import type { KnowledgeCard } from '../types/space';

export const OBSIDIAN_SEED_CARDS: KnowledgeCard[] = ${JSON.stringify(obsidianCards, null, 2)};
`;

  fs.writeFileSync(OUTPUT_FILE, fileContent, 'utf-8');
  console.log(`[sync:obsidian] Synced ${obsidianCards.length} sanitized notes with bidirectional [[WikiLinks]] -> src/data/generatedCards.ts`);
}

main();
