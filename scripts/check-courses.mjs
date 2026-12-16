// Lark DX研修のコースとPDFの抜け漏れを検査する（npm run check:courses）。
// 正は pdf-viewer.js の DOCS。standard 以外のキーは業種別コースで、/lark-training/<キー>/ のページを持つ。
// 見ること:
//   1. PDF・閲覧用画像が揃っているか、画像の枚数とPDFのページ数が合うか
//   2. 各ページの「PDF・全◯ページ・◯MB」が実物と合うか、PDFの ?v= がすべて同じか
//   3. 業種別コースが、一覧・料金・FAQ（本文とJSON-LD）・説明文・事業ページ・sitemap・社内ページに載っているか
//   4. PDFの本文に、案・特定の会社向けの表記が残っていないか（macOS のみ。PDFKit で読む）
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pub = resolve(root, 'public');
const errors = [];
const warnings = [];
const read = (p) => readFileSync(resolve(pub, p), 'utf8');

// PDFに残してはいけない表記（作成途中・特定の会社向け）。気づいたら足す。
const NG_WORDS = [/カリキュラム案/, /[（(]案[）)]/, /ドラフト/, /DRAFT/i, /両社/, /各社/, /グループ共通/, /御社/, /貴社/];
// 実在の会社名が入っていないか目で確かめる語（警告だけ）
const CHECK_WORDS = [/株式会社/, /有限会社/];

// ---------- pdf-viewer.js の DOCS を読む ----------
const viewer = read('assets/site/js/pdf-viewer.js');
const start = viewer.indexOf('const DOCS = {');
let depth = 0, end = -1;
for (let i = viewer.indexOf('{', start); i < viewer.length; i++) {
  if (viewer[i] === '{') depth++;
  if (viewer[i] === '}' && --depth === 0) { end = i + 1; break; }
}
const DOCS = vm.runInNewContext(`(${viewer.slice(viewer.indexOf('{', start), end)})`);

const htmlFiles = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = resolve(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith('.html')) htmlFiles.push(p);
  }
})(pub);
const html = new Map(htmlFiles.map((p) => [relative(pub, p), readFileSync(p, 'utf8')]));

const previewDir = resolve(pub, 'assets/pdf/preview');
const previewFiles = readdirSync(previewDir);
const mb = (bytes) => `${(bytes / 1e6).toFixed(2)}MB`;
const pdfFacts = {};

// ---------- 1・2 PDF・画像・表記 ----------
for (const [key, doc] of Object.entries(DOCS)) {
  const [pdfPath, query] = doc.pdf.split('?');
  const pdfFile = resolve(pub, `.${pdfPath}`);
  if (!existsSync(pdfFile)) { errors.push(`${key}: PDFが無い ${pdfPath}`); continue; }
  const bytes = statSync(pdfFile).size;
  pdfFacts[key] = { pdfPath, pdfFile, version: query, label: mb(bytes), pages: doc.pages.length };
  if (!doc.file?.endsWith('.pdf')) errors.push(`${key}: ダウンロード名（file）が .pdf で終わっていない`);

  for (const page of doc.pages) if (!existsSync(resolve(pub, `.${page}`))) errors.push(`${key}: 閲覧用画像が無い ${page}`);
  const prefix = doc.pages[0].split('/').pop().replace(/-p01\.\w+$/, '');
  const onDisk = previewFiles.filter((f) => new RegExp(`^${prefix}-p\\d+\\.`).test(f)).length;
  if (onDisk !== doc.pages.length) errors.push(`${key}: preview/ の ${prefix}-pNN が ${onDisk} 枚、pdf-viewer.js は ${doc.pages.length} 枚（古い画像の残り・作り忘れ）`);

  // PDFへのリンクの ?v= が pdf-viewer.js と同じか
  const linkRe = new RegExp(`${pdfPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\?[^"'\\s]*)?`, 'g');
  for (const [file, text] of html) {
    for (const m of text.matchAll(linkRe)) {
      if ((m[1] || '') !== (query ? `?${query}` : '')) errors.push(`${file}: ${pdfPath}${m[1] || ''} の版が pdf-viewer.js（?${query}）と違う`);
    }
    // 「PDF・全◯ページ・◯MB」が実物と合うか（pdf-box 内のボタンが指すPDFで照合）
    for (const box of text.matchAll(/<div class="pdf-box"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/g)) {
      if (!box[1].includes(pdfPath)) continue;
      const meta = box[1].match(/PDF・全(\d+)ページ・([\d.]+MB)/);
      if (!meta) { errors.push(`${file}: ${key} のPDF欄に「PDF・全◯ページ・◯MB」が無い`); continue; }
      if (+meta[1] !== doc.pages.length) errors.push(`${file}: ${key} が「全${meta[1]}ページ」、実際は ${doc.pages.length} ページ`);
      if (meta[2] !== mb(bytes)) errors.push(`${file}: ${key} が「${meta[2]}」、実際は ${mb(bytes)}`);
    }
  }
}

// ---------- 3 業種別コースの載せ漏れ ----------
const industries = Object.keys(DOCS).filter((k) => k !== 'standard');
const list = html.get('lark-training/index.html');
const faqHtml = list.match(/業種別の研修はありますか？<\/span>[\s\S]*?<\/details>/)?.[0] ?? '';
const faqLd = list.match(/"name": "業種別の研修はありますか？"[\s\S]*?"text": "([^"]*)"/)?.[1] ?? '';
const priceCard = list.match(/tag-outline">業種別コース<\/span>[\s\S]*?<\/article>/)?.[0] ?? '';
const description = list.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';

for (const key of industries) {
  const name = DOCS[key].title.split(' Lark')[0]; // 例: 美容サロン向け
  const page = `lark-training/${key}/index.html`;
  const url = `/lark-training/${key}/`;
  const need = [
    [html.has(page), `専用ページ public/${page} が無い`],
    [list.includes(`id="course-${key}"`) && list.includes(`href="${url}"`), '研修ページのコース一覧（#courses）にカードが無い'],
    [priceCard.includes(`${url}#guide`) && priceCard.includes(name.replace(/向け$/, '')), '研修ページの料金欄「業種別コース」に名前か受講案内へのリンクが無い'],
    [faqHtml.includes(`href="${url}"`) && faqHtml.includes(name), '研修ページのFAQ「業種別の研修はありますか？」（本文）に無い'],
    [faqLd.includes(name), '研修ページのFAQ（JSON-LD）に無い'],
    [description.includes(name), '研修ページの meta description に無い'],
    [html.get('services/index.html')?.includes(url), '事業・サービスのページ（/services/）にリンクが無い'],
    [read('sitemap.xml').includes(`https://salonflowlab.com${url}`), 'sitemap.xml に無い'],
    [html.get('internal/index.html')?.includes(url), '社内ページ（/internal/）に無い'],
  ];
  for (const [ok, message] of need) if (!ok) errors.push(`${key}（${name}）: ${message}`);
}
for (const [where, text] of [['FAQ本文', faqHtml], ['FAQ（JSON-LD）', faqLd]]) {
  const n = text.match(/(\d+)つのコース/)?.[1];
  if (n && +n !== industries.length) errors.push(`研修ページの${where}が「${n}つのコース」、業種別コースは ${industries.length} つ`);
}

// ---------- 4 PDFの本文（macOS のみ） ----------
const facts = Object.entries(pdfFacts);
let pdfTextChecked = false;
if (process.platform === 'darwin' && facts.length) {
  try {
    const out = execFileSync('swift', [resolve(root, 'scripts/pdf-text.swift'), ...facts.map(([, f]) => f.pdfFile)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
    const rows = out.trim().split('\n').map((line) => JSON.parse(line));
    for (const [key, f] of facts) {
      const row = rows.find((r) => r.file === f.pdfFile);
      if (!row) continue;
      if (row.pages !== f.pages) errors.push(`${key}: PDFは ${row.pages} ページ、閲覧用画像は ${f.pages} 枚（scripts/pdf-previews.swift で作り直す）`);
      for (const re of NG_WORDS) {
        const hit = row.text.match(new RegExp(`.{0,12}${re.source}.{0,12}`, re.flags.replace('g', '')));
        if (hit) errors.push(`${key}: PDFに「${hit[0].replace(/\s+/g, ' ').trim()}」（${re.source}）が残っている`);
      }
      for (const re of CHECK_WORDS) {
        const hits = [...new Set((row.text.match(new RegExp(`.{0,8}${re.source}.{0,8}`, 'g')) || []).map((s) => s.trim()))];
        if (hits.length) warnings.push(`${key}: PDFに会社名らしき表記（実在の会社なら外す）: ${hits.slice(0, 5).join(' / ')}`);
      }
    }
    pdfTextChecked = true;
  } catch (e) {
    warnings.push(`PDFの本文は読めなかったので検査を飛ばした（${String(e.message).split('\n')[0]}）`);
  }
} else {
  warnings.push('macOS ではないので、PDFの本文とページ数の検査を飛ばした');
}

for (const w of warnings) console.log(`注意: ${w}`);
if (errors.length) {
  console.error(`研修コースの検査で ${errors.length} 件見つかりました:`);
  for (const e of errors) console.error(`- ${e}`);
  process.exit(1);
}
console.log(`研修コース OK（${Object.keys(DOCS).length} コース${pdfTextChecked ? '・PDF本文も確認' : ''}）`);
