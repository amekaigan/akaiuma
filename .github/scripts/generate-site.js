const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();

/* =========================================================
   ▼▼▼ ここだけ書き換えれば全ページに反映されます ▼▼▼
   ========================================================= */

const SITE = {
  name: 'あかいうま',
  tagline: '物販の売上アップと業務効率化',
  url: 'https://akaiuma.com',
  // 記事を置くディレクトリ名（/blog/xxxxx/ という形になります）
  articlesDir: 'blog',
  logoWhite: '/assets/logo/logo-white.svg',
  logoColor: '/assets/logo/logo-mark.svg',
  description: '物販の現場で実際に手を動かしている運営者が、売上と効率化の実務を書いています。',
};

// 配色。ここを変えるとサイト全体の色が変わります
const C = {
  brand: '#A4243B',      // ブランドのえんじ
  brandDark: '#82182E',  // ホバー時の濃いえんじ
  brandBg: '#FBF4F5',    // えんじの薄い背景
  brandBorder: '#EBD3D8',
  ink: '#1F2328',        // 見出し・本文の黒
  inkSub: '#3D444D',     // 補助的な本文
  chrome: '#FFFFFF',     // ヘッダーの地色
  chromeSoft: '#F4F5F6', // フッター・表の見出しの地色
  chromeLine: '#E2E5E9', // ヘッダー・フッターの罫線
  textOnChrome: '#3D444D', // ヘッダー・フッターの文字
  muted: '#656C76',
  line: '#E4E7EB',
  bgSoft: '#F6F7F8',
};

// お知らせバー：text を空文字 '' にするとバー自体が非表示になります
const ANNOUNCE = {
  text: '',
  url: '/',
};

// トップページのスライダーに出す「おすすめ記事」の slug（表示順）
const FEATURED_SLUGS = [];

// 自社ツールへの導線を出すかどうか。
// /tool/ ページができるまでは false にしておく。理由は2つある。
//   1. /tool/ が存在しないので、出すと読者を404に送ることになる
//   2. 販売していないものを宣伝する形になり、CLAUDE.md 3節の開示義務の
//      扱いが曖昧になる（「開発・販売者です」と書くと事実と違う）
// /tool/ を公開したら true に戻すこと。記事下CTA・本文中のPR枠・
// ヘッダーのツールボタン・フッターのツールリンクが、まとめて復活する。
const TOOL_PAGE_READY = false;

// 記事下の大きめCTA
const CTA = {
  heading: '在庫と発注の判断を、勘から数字に変える',
  body: '複数チャネルの販売実績から発注量を判断するための考え方を、実際の運用手順としてまとめています。',
  publisher:
    '物販の現場で複数チャネルを運用している運営者が、実務で使っているやり方をそのまま書いています。',
  button: '詳しく見る →',
  url: '/tool/',
  previews: [],
};

// 本文中の広告枠（AUTO:AD マーカーがある記事だけに挿入されます）
const AD_SLOT = {
  label: 'PR',
  html: `<p style="margin:0 0 10px; font-weight:bold; color:${C.ink};">在庫の持ちすぎと欠品を、同時に減らす</p>
<a href="/tool/" style="display:inline-block; background:${C.brand}; color:#fff; text-decoration:none; font-weight:bold; padding:9px 20px; border-radius:6px; font-size:0.9em;">詳しく見る →</a>`,
};

// 開示ブロック（AUTO:DISCLOSURE マーカーがある記事に挿入されます）
// アフィリエイトリンクや自社ツールに触れる記事には必ず入れてください
const DISCLOSURE = {
  // ステマ規制への対応として、広告であることが一目で分かる文言にする
  affiliate: '本記事はアフィリエイト広告を含みます。',
  owned: `本記事で紹介している自社ツールは、当サイト運営者が開発・販売しているものです。作っている側の立場であることを明示したうえで、向き不向きを書いています。`,
};

// ===== 記事本文中への自動挿入の設定 =====
const TOC_MIN_H2 = 4;
const AD_MIN_H2 = 5;
const AD_BEFORE_NTH_H2 = 3;

// PR枠を入れないパス（正規表現）
const NO_AD_PATH = /(^|\/)(tool|about|privacy|law)\//;

// Google Analytics 4 の測定ID（G-XXXXXXXXXX の形式）
const GA4_ID = 'G-46K4RT2PMF';
// Cloudflare Web Analytics の計測タグ（集計画面の「訪問（Cloudflare）」はこれで数えます）
const CF_BEACON_TOKEN = '54df02186b654fd491f933d6056a3dba';

// カテゴリ。左が表示名、右がURLのアンカーになるID
const CATEGORY_TO_ID = {
  'リサーチ': 'research',
  '仕入れ': 'sourcing',
  '販路・集客': 'sales',
  '在庫管理': 'inventory',
  '数字管理': 'numbers',
  '業務効率化': 'efficiency',
};

// サムネイル（バナー）用。カテゴリごとの地色と、白い円の中に描く場面（sceneArt）。
// 骨格はすべて共通で、変わるのはここの色と場面と記事ごとの短いコピーだけ。
// 小さく並んだときに、色と形で「何の話か」が分かるようにするための対応表。
const CATEGORY_LOOK = {
  'リサーチ':   { tint: '#F3F1FB', ink: '#4C3E8E', icon: 'search' },
  '仕入れ':     { tint: '#FDF2EC', ink: '#9A4A18', icon: 'box' },
  '販路・集客': { tint: '#FBF1F3', ink: '#A4243B', icon: 'cart' },
  '在庫管理':   { tint: '#EFF4F2', ink: '#1F5D4C', icon: 'stack' },
  '数字管理':   { tint: '#EEF3F9', ink: '#1F4E79', icon: 'chart' },
  '業務効率化': { tint: '#F6F3EC', ink: '#6B5312', icon: 'gear' },
};

// 一覧で「絵」として目に入るように、カテゴリごとの小さな場面を描く。
// 座標は中心を (0,0) にした 360×360 の範囲。白い円の上に載せるので、地は描かない。
// 色はカテゴリの濃い色（ink）と薄い色（tint）、差し色のえんじだけを使う。
function sceneArt(name, ink, tint) {
  const R = C.brand;
  switch (name) {
    case 'search':
      // 資料の上に虫眼鏡
      return `<rect x="-130" y="-120" width="190" height="230" rx="14" fill="${tint}" stroke="${ink}" stroke-width="8"/>
  <rect x="-100" y="-86" width="110" height="14" rx="7" fill="${ink}"/>
  <rect x="-100" y="-54" width="130" height="12" rx="6" fill="${ink}" opacity=".35"/>
  <rect x="-100" y="-28" width="96" height="12" rx="6" fill="${ink}" opacity=".35"/>
  <rect x="-100" y="40" width="22" height="44" fill="${ink}" opacity=".5"/><rect x="-70" y="14" width="22" height="70" fill="${ink}" opacity=".7"/><rect x="-40" y="-2" width="22" height="86" fill="${ink}"/>
  <circle cx="58" cy="22" r="70" fill="#FFFFFF" fill-opacity=".75" stroke="${ink}" stroke-width="16"/>
  <circle cx="58" cy="22" r="40" fill="none" stroke="${R}" stroke-width="8" stroke-dasharray="60 200" stroke-linecap="round"/>
  <line x1="110" y1="74" x2="150" y2="114" stroke="${ink}" stroke-width="26" stroke-linecap="round"/>`;
    case 'box':
      // 届いた段ボールの山と、入ってくる矢印
      return `<g stroke="${ink}" stroke-width="7" stroke-linejoin="round">
  <rect x="-130" y="10" width="120" height="100" rx="6" fill="${tint}"/>
  <rect x="0" y="10" width="120" height="100" rx="6" fill="${tint}"/>
  <rect x="-66" y="-92" width="120" height="100" rx="6" fill="${tint}"/>
  </g>
  <rect x="-82" y="10" width="24" height="40" fill="${ink}" opacity=".85"/>
  <rect x="48" y="10" width="24" height="40" fill="${ink}" opacity=".85"/>
  <rect x="-18" y="-92" width="24" height="40" fill="${R}"/>
  <path d="M-160 -120 h70 M-112 -142 l24 22 -24 22" fill="none" stroke="${R}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'cart':
      // 縞の日よけの店先と、値札
      return `<rect x="-130" y="-40" width="260" height="160" rx="8" fill="${tint}" stroke="${ink}" stroke-width="8"/>
  <path d="M-150 -40 L-130 -110 H130 L150 -40 Z" fill="#FFFFFF" stroke="${ink}" stroke-width="8" stroke-linejoin="round"/>
  <path d="M-108 -110 L-118 -40 H-66 L-62 -110 Z M-16 -110 L-22 -40 H22 L16 -110 Z M62 -110 L66 -40 H118 L108 -110 Z" fill="${R}"/>
  <path d="M-150 -40 h300" stroke="${ink}" stroke-width="8"/>
  <rect x="-104" y="0" width="96" height="80" rx="6" fill="#FFFFFF" stroke="${ink}" stroke-width="7"/>
  <rect x="26" y="0" width="70" height="120" rx="6" fill="${ink}"/>
  <circle cx="82" cy="62" r="5" fill="#FFFFFF"/>
  <g transform="translate(96 -150) rotate(18)"><path d="M0 0 h62 l20 26 -20 26 h-62 Z" fill="${R}"/><circle cx="62" cy="26" r="7" fill="#FFFFFF"/><rect x="12" y="20" width="34" height="12" rx="6" fill="#FFFFFF"/></g>`;
    case 'stack':
      // 棚に並んだ在庫。ひとつだけ数え終わった印
      return `<g stroke="${ink}" stroke-width="8" stroke-linecap="round">
  <line x1="-150" y1="-10" x2="150" y2="-10"/><line x1="-150" y1="120" x2="150" y2="120"/>
  <line x1="-140" y1="-130" x2="-140" y2="140"/><line x1="140" y1="-130" x2="140" y2="140"/>
  </g>
  <g stroke="${ink}" stroke-width="6" stroke-linejoin="round" fill="${tint}">
  <rect x="-122" y="-90" width="70" height="76"/><rect x="-44" y="-70" width="60" height="56"/><rect x="24" y="-96" width="96" height="82"/>
  <rect x="-122" y="40" width="96" height="76"/><rect x="-18" y="56" width="60" height="60"/><rect x="50" y="30" width="72" height="86"/>
  </g>
  <rect x="58" y="-96" width="28" height="30" fill="${ink}" opacity=".85"/>
  <rect x="-88" y="40" width="28" height="30" fill="${ink}" opacity=".85"/>
  <circle cx="110" cy="-128" r="34" fill="${R}"/>
  <path d="M94 -128 l12 12 22 -24" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'chart':
      // 棒グラフと、右肩の折れ線
      return `<rect x="-150" y="-130" width="300" height="250" rx="16" fill="${tint}" stroke="${ink}" stroke-width="8"/>
  <line x1="-118" y1="88" x2="118" y2="88" stroke="${ink}" stroke-width="6"/>
  <rect x="-104" y="28" width="38" height="60" rx="4" fill="${ink}" opacity=".45"/>
  <rect x="-48" y="-6" width="38" height="94" rx="4" fill="${ink}" opacity=".7"/>
  <rect x="8" y="12" width="38" height="76" rx="4" fill="${ink}" opacity=".55"/>
  <rect x="64" y="-50" width="38" height="138" rx="4" fill="${ink}"/>
  <polyline points="-85,-10 -29,-46 27,-30 83,-96" fill="none" stroke="${R}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="-85" cy="-10" r="10" fill="#FFFFFF" stroke="${R}" stroke-width="7"/><circle cx="-29" cy="-46" r="10" fill="#FFFFFF" stroke="${R}" stroke-width="7"/>
  <circle cx="27" cy="-30" r="10" fill="#FFFFFF" stroke="${R}" stroke-width="7"/><circle cx="83" cy="-96" r="10" fill="#FFFFFF" stroke="${R}" stroke-width="7"/>`;
    case 'gear':
      // 噛み合う歯車と時計
      return `<circle cx="-40" cy="20" r="78" fill="none" stroke="${ink}" stroke-width="30" stroke-dasharray="22 19"/>
  <circle cx="-40" cy="20" r="72" fill="${tint}" stroke="${ink}" stroke-width="8"/>
  <circle cx="-40" cy="20" r="24" fill="#FFFFFF" stroke="${ink}" stroke-width="8"/>
  <circle cx="86" cy="-70" r="46" fill="none" stroke="${ink}" stroke-width="24" stroke-dasharray="16 14" opacity=".75"/>
  <circle cx="86" cy="-70" r="42" fill="${tint}" stroke="${ink}" stroke-width="7" opacity=".9"/>
  <circle cx="86" cy="-70" r="13" fill="#FFFFFF" stroke="${ink}" stroke-width="7"/>
  <circle cx="96" cy="88" r="52" fill="#FFFFFF" stroke="${R}" stroke-width="10"/>
  <path d="M96 58 V88 L118 102" fill="none" stroke="${R}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
    default:
      return '';
  }
}

// タグ。左が表示名、右がURLになるID（/tag/rakuten/ という形）
// ここにないタグが記事に書かれていた場合は、警告を出して無視します
const TAG_TO_ID = {
  '楽天市場': 'rakuten',
  'Amazon': 'amazon',
  'Yahoo!ショッピング': 'yahoo',
  '自社サイト': 'own-shop',
  '複数チャネル運用': 'multi-channel',
};

// タグページを作る最低本数。これ未満のタグは記事下に表示するだけでページを作りません
// （中身の薄いページを量産しないため）
const TAG_MIN_ARTICLES = 3;

/* =========================================================
   ▲▲▲ 書き換えるのはここまで ▲▲▲
   ========================================================= */

const ARTICLES_DIR = path.join(ROOT, SITE.articlesDir);
const ARTICLES_INDEX = path.join(ARTICLES_DIR, 'index.html');
const TOP_INDEX = path.join(ROOT, 'index.html');
const SITEMAP = path.join(ROOT, 'sitemap.xml');
const SEARCH_INDEX = path.join(ROOT, 'search-index.json');
const THUMB_DIR = path.join(ROOT, 'assets', 'thumb');
const SITE_URL = SITE.url;
const VISIBLE_COUNT = 5;
const CATEGORY_ORDER = Object.values(CATEGORY_TO_ID);
const TAG_ORDER = Object.values(TAG_TO_ID);
const TAG_DIR = path.join(ROOT, 'tag');
const ROBOTS = path.join(ROOT, 'robots.txt');
// ページを生成したタグのID。記事下のタグをリンクにするかの判断に使う
let TAG_PAGE_IDS = new Set();
const LEVEL_LABEL = { beginner: '初心者向け', intermediate: '中級者向け' };

function extractMeta(content) {
  const m = content.match(/<!--([\s\S]*?)-->/);
  if (!m) return null;
  const block = m[1];
  const get = (key) => {
    const mm = block.match(new RegExp(`^${key}:[ \\t]*(.+)$`, 'm'));
    return mm ? mm[1].trim() : null;
  };
  return {
    title: get('title'),
    meta: get('meta'),
    permalink: get('permalink'),
    published: get('published'),
    updated: get('updated'),
    verified: get('verified'),
    category: get('category'),
    level: get('level'),
    disclosure: get('disclosure'),
    thumb: get('thumb'),
    thumbcopy: get('thumbcopy'),
    takeaways: get('takeaways'),
    tags: get('tags'),
  };
}

// tags: 楽天市場, Amazon → ['楽天市場', 'Amazon']
// 辞書にない名前は警告して捨てる。表記ゆれでタグが分裂するのを防ぐため
function parseTags(raw, permalink) {
  if (!raw) return [];
  const names = [];
  for (const part of raw.split(/[,、]/)) {
    const name = part.trim();
    if (!name) continue;
    if (!TAG_TO_ID[name]) {
      console.warn(`未定義のタグ: ${name} (${permalink})`);
      continue;
    }
    if (!names.includes(name)) names.push(name);
  }
  return names;
}

function articlesWithTag(articles, name) {
  return articles.filter((a) => (a.tagList || []).includes(name));
}

function slugOf(permalink) {
  return (permalink || '').replace(/\/$/, '').split('/').pop();
}

function thumbOf(article) {
  if (article.thumb) return article.thumb;
  const slug = slugOf(article.permalink);
  for (const ext of ['svg', 'png', 'webp', 'jpg']) {
    if (fs.existsSync(path.join(THUMB_DIR, `${slug}.${ext}`))) {
      return `/assets/thumb/${slug}.${ext}`;
    }
  }
  return buildAutoThumb(article, slug);
}

/* 記事ごとの手描き画像がないときは、バナー型のサムネイルをSVGで自動生成する。
   骨格は全記事で共通。変わるのはカテゴリの色とアイコン、そして記事ごとの短いコピーだけ。
   コピーはメタ情報の thumbcopy を使い、なければタイトルから作る。
   手で用意した画像を使いたい場合は assets/thumb/<slug>.svg などに置けば、そちらが優先される。 */
function buildAutoThumb(article, slug) {
  if (!slug) return null;
  const look = CATEGORY_LOOK[article.category] || { tint: C.bgSoft, ink: C.brand, icon: '' };
  const copy = (article.thumbcopy || '').trim() || shortTitle(article.title);
  // 文字は左の半分に収める。右の半分は絵に使う
  // 1行が長いときは、絵の円にかからないよう字を小さくする
  // thumbcopy に「/」があれば、そこで改行する（2026-12-27）。なければ自動で折り返す
  const lines = copy.includes('/') ? copy.split('/').map((t) => t.trim()).filter(Boolean).slice(0, 3) : wrapForThumb(copy, 8, 3);
  // 半角の英数字は、全角の0.6文字分として数える
  const longest = Math.max(...lines.map((ln) => [...ln].reduce((w, ch) => w + (/[ -~]/.test(ch) ? 0.6 : 1), 0)));
  const size = Math.min(lines.length >= 3 ? 70 : lines.length === 2 ? 80 : 88, Math.floor(580 / longest));
  const top = 330 - ((lines.length - 1) * (size * 1.32)) / 2;
  const text = lines
    .map((ln, i) =>
      `    <text x="80" y="${Math.round(top + i * size * 1.32)}" font-size="${size}" font-weight="700" fill="#FFFFFF">${escapeHtml(ln)}</text>`
    )
    .join('\n');
  const label = article.category || '';

  // 地は濃い色で全面を塗る。白地に文字だけだと、一覧で文章の一部に見えてしまうため。
  // グラデーションや影は使わず、同じ色の濃淡の面だけで組む（フラットデザイン）
  const horse = 'M4 64 L9 54 L26 38 L44 21 L45 9 L51 0 L59 15 L62 13 L72 1 L79 19 L85 34 L88 60 L84 96 L48 96 L40 86 L26 78 L12 70 Z';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${escapeHtml(copy.replace(/\//g, ' '))}">
  <defs>
    <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="3" fill="#FFFFFF" fill-opacity=".16"/></pattern>
  </defs>
  <rect width="1200" height="630" fill="${look.ink}"/>
  <polygon points="560,630 1200,150 1200,630" fill="#000000" fill-opacity=".14"/>
  <rect x="0" y="0" width="300" height="120" fill="url(#dots)"/>
  <circle cx="1140" cy="58" r="16" fill="#FFFFFF" fill-opacity=".22"/>
  <circle cx="950" cy="315" r="244" fill="#FFFFFF" fill-opacity=".1"/>
  <circle cx="950" cy="315" r="200" fill="#FFFFFF"/>
  <g transform="translate(950 322) scale(0.8)">
  ${sceneArt(look.icon, look.ink, look.tint)}
  </g>
  <g font-family="'Hiragino Sans','Yu Gothic UI','Noto Sans JP','Meiryo',sans-serif">
    <text x="80" y="112" font-size="34" font-weight="700" fill="#FFFFFF" fill-opacity=".85" letter-spacing="4">${escapeHtml(label)}</text>
${text}
    <g transform="translate(80 490) scale(0.5)"><path fill="#FFFFFF" d="${horse}"/><circle cx="34" cy="44" r="3.8" fill="${look.ink}"/></g>
    <text x="138" y="534" font-size="30" font-weight="700" fill="#FFFFFF" letter-spacing="3">${escapeHtml(SITE.name)}</text>
  </g>
</svg>
`;
  const dir = path.join(THUMB_DIR, 'auto');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${slug}.svg`);
  const prev = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (prev !== svg) fs.writeFileSync(file, svg);
  return `/assets/thumb/auto/${slug}.svg`;
}

/* 日本語には単語の区切りがないので、句読点・助詞の後ろと、ひらがなから漢字に変わる所で折り返す。
   2行に収まる長さなら、行の長さがそろう位置を選ぶ（「最初の1店をどこに／出すか」のような偏りを避ける） */
function wrapForThumb(text, perLine, maxLines) {
  const src = (text || '').trim();
  const marks = ['、', '。', '，', 'は', 'が', 'に', 'を', 'で', 'と', 'も'];
  const hira = /[\u3041-\u3096]/;
  const kanji = /[\u4E00-\u9FFF々]/;
  const lines = [];
  let rest = src;
  while (rest.length > 0 && lines.length < maxLines) {
    if (rest.length <= perLine) {
      lines.push(rest);
      break;
    }
    // cuts は「その文字の後ろで切る」位置（切った後の1行目の長さ）
    const cuts = [];
    for (let i = Math.floor(perLine * 0.4) - 1; i < Math.min(perLine + 1, rest.length - 1); i++) {
      if (marks.includes(rest[i]) || (hira.test(rest[i]) && kanji.test(rest[i + 1]))) cuts.push(i + 1);
    }
    let at = perLine;
    if (cuts.length > 0) {
      const fitsTwo = cuts.filter((c) => rest.length - c <= perLine + 1);
      at = rest.length <= perLine * 2 + 1 && fitsTwo.length > 0
        ? fitsTwo.reduce((best, c) => (Math.abs(c - rest.length / 2) < Math.abs(best - rest.length / 2) ? c : best))
        : cuts[cuts.length - 1];
    }
    lines.push(rest.slice(0, at).replace(/[、，]$/, ''));
    rest = rest.slice(at);
  }
  if (rest.length > 0 && lines.length === maxLines) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, perLine - 1) + '…';
  }
  return lines;
}

function loadArticles() {
  if (!fs.existsSync(ARTICLES_DIR)) return [];
  const dirs = fs
    .readdirSync(ARTICLES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.'));
  const articles = [];
  for (const d of dirs) {
    const filePath = path.join(ARTICLES_DIR, d.name, 'index.html');
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, 'utf-8');
    if (content.includes('name="robots" content="noindex')) continue;
    const info = extractMeta(content);
    if (!info || !info.permalink || !info.category) continue;
    if (!CATEGORY_TO_ID[info.category]) {
      console.warn(`未定義のカテゴリ: ${info.category} (${info.permalink})`);
      continue;
    }
    if (!info.level) console.warn(`level がありません: ${info.permalink}`);
    info.tagList = parseTags(info.tags, info.permalink);
    info.file = filePath;
    articles.push(info);
  }
  articles.sort((a, b) => (b.published || '').localeCompare(a.published || ''));
  return articles;
}

function escapeHtml(str) {
  return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function levelBadge(level) {
  if (!level || !LEVEL_LABEL[level]) return '';
  const isBeg = level === 'beginner';
  const bg = isBeg ? '#EEF2FF' : C.brandBg;
  const fg = isBeg ? '#3730A3' : C.brandDark;
  return `<span style="display:inline-block; font-size:0.72em; font-weight:bold; color:${fg}; background:${bg}; border-radius:4px; padding:2px 8px; margin-left:8px;">${LEVEL_LABEL[level]}</span>`;
}

function cardHtml(article) {
  return `<div style="border:1px solid ${C.line}; border-radius:8px; padding:20px; margin:20px 0;">
  <p style="font-size:0.8em; color:${C.brand}; font-weight:bold; margin:0 0 6px;">${escapeHtml(article.category)}${levelBadge(article.level)}</p>
  <h3 style="margin:0 0 8px; font-size:1.1em;"><a href="${article.permalink}" style="color:${C.ink}; text-decoration:none;">${escapeHtml(shortTitle(article.title))}</a></h3>
  <p style="color:${C.muted}; margin:0;">${escapeHtml(article.meta)}</p>
</div>`;
}

function categoryBlockHtml(catArticles) {
  const visible = catArticles.slice(0, VISIBLE_COUNT);
  const rest = catArticles.slice(VISIBLE_COUNT);
  let html = visible.map(cardHtml).join('\n\n');
  if (rest.length > 0) {
    const restHtml = rest.map(cardHtml).join('\n\n');
    html += `\n\n<details style="margin-top:8px;">
  <summary style="cursor:pointer; color:${C.brand}; font-weight:bold; padding:10px 0; font-size:0.95em;">もっと見る（残り${rest.length}件）</summary>
  <div style="margin-top:8px;">
${restHtml}
  </div>
</details>`;
  }
  return html;
}

function replaceBetweenMarkers(content, markerName, innerHtml, quiet) {
  const startMarker = `<!-- AUTO:${markerName}:START -->`;
  const endMarker = `<!-- AUTO:${markerName}:END -->`;
  const regex = new RegExp(`${startMarker}[\\s\\S]*?${endMarker}`);
  if (!regex.test(content)) {
    if (!quiet) console.warn(`マーカーが見つかりません: ${markerName}`);
    return content;
  }
  return content.replace(regex, `${startMarker}\n${innerHtml}\n${endMarker}`);
}

function hasMarker(content, markerName) {
  return content.includes(`<!-- AUTO:${markerName}:START -->`);
}

/* ---------------- 共通パーツ ---------------- */

function headerHtml() {
  const A = SITE.articlesDir;
  return `<header style="background:${C.chrome}; border-bottom:1px solid ${C.chromeLine}; position:sticky; top:0; z-index:100; box-shadow:0 1px 3px rgba(31,35,40,.06);">
  <div style="max-width:860px; margin:0 auto; padding:12px 16px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
    <a class="brand" href="/" style="text-decoration:none; display:flex; align-items:center; gap:10px; min-width:0;"><img src="${SITE.logoColor}" alt="" style="height:34px; width:auto; display:block; flex:0 0 auto;"><span class="brand-text"><strong>${SITE.name}</strong><span class="brand-tagline">${SITE.tagline}</span></span></a>
    <input type="checkbox" id="navToggle">
    <label for="navToggle" id="navBtn" aria-label="メニュー">
      <svg class="ic-open" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${C.inkSub}" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      <svg class="ic-close" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${C.inkSub}" stroke-width="2" stroke-linecap="round"><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></svg>
    </label>
    <nav id="siteNav">
      <div id="searchWrap">
        <input id="siteSearch" type="search" placeholder="記事を検索" autocomplete="off">
        <button id="searchClear" type="button" aria-label="検索をやめる">✕</button>
        <div id="searchResults"></div>
      </div>
      <a href="/">ホーム</a>
      <a href="/${A}/">記事一覧</a>
      <a href="/${A}/#inventory">在庫管理</a>
      <a href="/about/">このサイトについて</a>
      ${TOOL_PAGE_READY ? '<a href="/tool/" class="nav-cta">ツール</a>' : ''}
      <label for="navToggle" class="nav-close">✕ 閉じる</label>
    </nav>
  </div>
</header>
<style>
  body { margin:0; }
  .brand-text { display:flex; flex-direction:column; line-height:1.3; min-width:0; }
  .brand-text strong { font-size:1.05em; font-weight:700; color:${C.ink}; letter-spacing:.04em; }
  .brand-tagline { font-size:0.68em; color:${C.muted}; white-space:nowrap; }
  @media (max-width: 340px) { .brand-tagline { display:none; } }
  #navToggle { display:none; }
  #siteNav, #siteNav *, #searchWrap, #searchWrap * { box-sizing:border-box; }
  #searchClear { display:none; position:absolute; top:50%; transform:translateY(-50%); right:10px; background:none; border:0; color:${C.muted}; font-size:0.9em; cursor:pointer; padding:4px 6px; line-height:1; }
  #searchClear:hover { color:${C.ink}; }
  #navBtn .ic-close { display:none; }
  #navToggle:checked ~ #navBtn .ic-open { display:none; }
  #navToggle:checked ~ #navBtn .ic-close { display:block; }
  .nav-close { display:none; }
  #siteNav a { color:${C.textOnChrome}; text-decoration:none; font-size:0.9em; }
  #siteNav a.nav-cta { color:#fff; background:${C.brand}; font-weight:bold; padding:7px 16px; border-radius:999px; font-size:0.85em; }
  #searchWrap { position:relative; }
  #siteSearch { box-sizing:border-box; max-width:100%; background:${C.chromeSoft}; border:1px solid ${C.chromeLine}; color:${C.ink}; border-radius:999px; padding:7px 30px 7px 34px; font-size:0.85em; width:140px; outline:none; background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%23656C76' stroke-width='2'><circle cx='7' cy='7' r='5'/><line x1='11' y1='11' x2='15' y2='15' stroke-linecap='round'/></svg>"); background-repeat:no-repeat; background-position:11px center; }
  #siteSearch::placeholder { color:${C.muted}; }
  #siteSearch:focus { border-color:${C.brand}; }
  #searchResults { display:none; position:absolute; top:42px; right:0; width:300px; max-height:320px; overflow-y:auto; background:#fff; border-radius:10px; box-shadow:0 10px 30px rgba(31,35,40,.18); z-index:200; text-align:left; }
  @media (min-width: 681px) {
    label[for="navToggle"] { display:none; }
    #siteNav { display:flex; align-items:center; gap:22px; }
    #siteSearch { width:210px; }
    .nav-close { display:none !important; }
    #siteNav a { position:relative; padding:6px 0; transition:color .15s; }
    #siteNav a:not(.nav-cta):hover { color:${C.brand}; }
    #siteNav a:not(.nav-cta)::after { content:""; position:absolute; left:0; right:0; bottom:0; height:2px; background:${C.brand}; transform:scaleX(0); transition:transform .15s; }
    #siteNav a:not(.nav-cta):hover::after { transform:scaleX(1); }
    #siteNav a.nav-cta:hover { background:${C.brandDark}; }
  }
  @media (max-width: 680px) {
    label[for="navToggle"] { display:block; cursor:pointer; padding:4px; }
    #siteNav { display:none; order:3; width:100vw; max-width:100vw; flex:0 0 auto; box-sizing:border-box; flex-direction:column; align-items:stretch; gap:0; margin:6px -16px -4px; padding:6px 16px 14px; border-top:1px solid ${C.chromeLine}; }
    #navToggle:checked ~ #siteNav { display:flex; }
    #siteNav a { display:flex; align-items:center; justify-content:space-between; padding:15px 2px; border-bottom:1px solid ${C.chromeLine}; font-size:0.95em; }
    #siteNav a::after { content:"›"; color:${C.muted}; font-size:1.2em; }
    #siteNav a.nav-cta { justify-content:center; margin-top:16px; padding:14px; border-radius:8px; border-bottom:none; font-size:0.95em; }
    #siteNav a.nav-cta::after { content:""; }
    #searchWrap { margin:8px 0 10px; width:100%; }
    #siteSearch { width:100%; font-size:16px; padding-top:11px; padding-bottom:11px; }
    .nav-close { display:block; text-align:center; color:${C.muted}; font-size:0.85em; padding:16px 0 4px; cursor:pointer; }
    #searchResults { width:100%; right:auto; left:0; top:50px; }
  }
  .ak-article h2, .ak-article h3 { scroll-margin-top: 84px; }
  #toTop { position:fixed; right:16px; bottom:20px; width:46px; height:46px; border-radius:50%; background:${C.brand}; border:1px solid ${C.brand}; color:#fff; display:none; align-items:center; justify-content:center; cursor:pointer; z-index:90; box-shadow:0 6px 18px rgba(31,35,40,.22); padding:0; }
  #toTop:hover { background:${C.brandDark}; border-color:${C.brandDark}; }
  #toTop.show { display:flex; }
  @media (min-width: 681px) { #toTop { right:28px; bottom:28px; width:50px; height:50px; } }
</style>
<button id="toTop" type="button" aria-label="ページ上部へ戻る">
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="6"/><polyline points="5,13 12,6 19,13"/></svg>
</button>
<script>
(function(){
  var input=document.getElementById('siteSearch');
  var box=document.getElementById('searchResults');
  if(!input||!box)return;
  var data=null,loading=false;
  function load(){
    if(data||loading)return;loading=true;
    fetch('/search-index.json').then(function(r){return r.json();}).then(function(j){data=j;loading=false;render();}).catch(function(){loading=false;});
  }
  function closeRow(){
    return '<button type="button" id="searchClose" style="display:block; width:100%; background:${C.bgSoft}; border:0; border-top:1px solid ${C.line}; color:${C.muted}; font-size:0.8em; padding:11px; cursor:pointer;">閉じる</button>';
  }
  function render(){
    var q=input.value.trim().toLowerCase();
    if(!q||!data){box.style.display='none';box.innerHTML='';return;}
    var hits=data.filter(function(a){
      return (a.t+' '+a.m+' '+a.c+' '+(a.g||'')).toLowerCase().indexOf(q)>-1;
    }).slice(0,8);
    if(hits.length===0){
      box.innerHTML='<p style="margin:0; padding:16px; color:${C.muted}; font-size:0.85em;">該当する記事がありません</p>'+closeRow();
    }else{
      box.innerHTML=hits.map(function(a){
        return '<a href="'+a.u+'" style="display:block; padding:12px 15px; border-bottom:1px solid ${C.line}; text-decoration:none;">'+
        '<span style="display:block; font-size:0.7em; color:${C.brand}; font-weight:bold; margin-bottom:3px;">'+a.c+'</span>'+
        '<span style="display:block; font-size:0.85em; color:${C.ink}; line-height:1.45;">'+a.t+'</span></a>';
      }).join('')+closeRow();
    }
    box.style.display='block';
  }
  var clr=document.getElementById('searchClear');
  function close(){box.style.display='none';}
  function toggleClear(){if(clr)clr.style.display=input.value?'block':'none';}
  input.addEventListener('focus',load);
  input.addEventListener('input',function(){load();render();toggleClear();});
  input.addEventListener('keydown',function(e){if(e.key==='Escape'){input.value='';close();toggleClear();input.blur();}});
  if(clr)clr.addEventListener('click',function(){input.value='';close();toggleClear();input.focus();});
  box.addEventListener('click',function(e){
    if(e.target.id==='searchClose'){input.value='';close();toggleClear();}
  });
  document.addEventListener('click',function(e){
    if(!document.getElementById('searchWrap').contains(e.target)){close();}
  });
})();
(function(){
  var btn=document.getElementById('toTop');
  if(!btn)return;
  function upd(){ if(window.scrollY>400){btn.classList.add('show');}else{btn.classList.remove('show');} }
  window.addEventListener('scroll',upd,{passive:true});
  btn.addEventListener('click',function(){ window.scrollTo({top:0,behavior:'smooth'}); });
  upd();
})();
</script>`;
}

const HEAD_START = '<!-- AUTO:HEAD:START -->';
const HEAD_END = '<!-- AUTO:HEAD:END -->';

// level と category を GA4 に渡す。3ヶ月後の層別集計はこれを使います
function headTagsHtml(info) {
  const cf = CF_BEACON_TOKEN
    ? `\n<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "${CF_BEACON_TOKEN}"}'></script><!-- End Cloudflare Web Analytics -->`
    : '';
  const css = `<link rel="stylesheet" href="/assets/css/article.css">${cf}`;
  if (!GA4_ID) return css;
  const dims =
    info && info.level
      ? `\n  gtag('set', 'user_properties', {});\n  gtag('set', { article_level: '${info.level}', article_category: '${(info.category || '').replace(/'/g, '')}' });`
      : '';
  return `${css}
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA4_ID}"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());${dims}
  gtag('config', '${GA4_ID}');
</script>`;
}

function applyHeadTags(content) {
  const info = extractMeta(content);
  const inner = headTagsHtml(info);
  const block = `${HEAD_START}\n${inner}\n${HEAD_END}`;
  const regex = new RegExp(`${HEAD_START}[\\s\\S]*?${HEAD_END}`);
  if (regex.test(content)) return content.replace(regex, block);
  if (!content.includes('</head>')) return content;
  return content.replace('</head>', `${block}\n</head>`);
}

function announceHtml() {
  if (!ANNOUNCE.text) return '';
  return `<div style="background:${C.brandBg}; border-bottom:1px solid ${C.brandBorder};">
  <div style="max-width:860px; margin:0 auto; padding:9px 16px; font-size:0.86em; line-height:1.5; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
    <span style="background:${C.brand}; color:#fff; font-weight:bold; font-size:0.85em; padding:2px 8px; border-radius:4px; margin-right:8px;">お知らせ</span><a href="${ANNOUNCE.url}" style="color:${C.ink}; text-decoration:underline;">${escapeHtml(ANNOUNCE.text)} →</a>
  </div>
</div>`;
}

// 開示ブロック。記事のメタに disclosure: affiliate / owned / both を書くと出し分けます
function disclosureHtml(article) {
  if (!article) return '';
  const kind = (article.disclosure || '').trim();
  const parts = [];
  if (kind === 'affiliate' || kind === 'both') parts.push(DISCLOSURE.affiliate);
  if (kind === 'owned' || kind === 'both') parts.push(DISCLOSURE.owned);
  if (parts.length === 0) return '';
  const label = `<strong style="display:inline-block; font-size:0.9em; color:${C.inkSub}; border:1px solid ${C.chromeLine}; border-radius:3px; padding:0 6px; margin-right:8px; background:#fff;">PR</strong>`;
  return `<div style="box-sizing:border-box; width:min(720px, calc(100% - 32px)); background:${C.bgSoft}; border:1px solid ${C.line}; border-radius:6px; padding:12px 14px; margin:0 auto 24px; font-size:0.82em; line-height:1.75; color:${C.inkSub};">
${parts.map((p, i) => `  <p style="margin:0 0 4px;">${i === 0 ? label : ''}${escapeHtml(p)}</p>`).join('\n')}
</div>`;
}

function articleSchemaHtml(article) {
  if (!article) return '';
  const img = thumbOf(article);
  const obj = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.meta,
    datePublished: article.published,
    dateModified: article.updated || article.published,
    mainEntityOfPage: { '@type': 'WebPage', '@id': SITE_URL + article.permalink },
    author: { '@type': 'Organization', name: SITE.name },
    publisher: {
      '@type': 'Organization',
      name: SITE.name,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}${SITE.logoColor}` },
    },
  };
  if (img) obj.image = SITE_URL + img;
  return `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2)}\n</script>`;
}

/* ---------------- 記事上部の見出しブロック ---------------- */

function headlineHtml(title) {
  const t = (title || '').replace(new RegExp(`\\s*[|｜]\\s*${SITE.name}.*$`), '');
  const parts = t.split(/[|｜]/);
  return parts.map((s) => escapeHtml(s.trim())).join('<br>');
}

function formatJpDate(d) {
  if (!d) return '';
  const m = d.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return d;
  return `${m[1]}年${Number(m[2])}月${Number(m[3])}日`;
}

function articleHeadHtml(article, content) {
  if (!article) return '';
  const pub = formatJpDate(article.published);
  const upd = formatJpDate(article.updated);
  const ver = formatJpDate(article.verified);
  const min = readingMinutes(content);
  let meta = `<span>公開：${pub}</span>`;
  if (upd && upd !== pub) meta += `<span>更新：${upd}</span>`;
  if (ver) meta += `<span>料金・仕様の確認：${ver}</span>`;
  if (min) meta += `<span>読了：約${min}分</span>`;
  const img = thumbOf(article);
  const banner = img
    ? `<img class="article-thumb" src="${img}" alt="" width="1200" height="630">`
    : '';
  return `${readBarHtml()}
<div class="article-header" data-level="${escapeHtml(article.level || '')}">
  <div class="article-category">${escapeHtml(article.category)}${levelBadge(article.level)}</div>
  <h1>${headlineHtml(article.title)}</h1>
  <div class="article-meta">${meta}</div>
</div>
${disclosureHtml(article)}
${banner}
${takeawaysHtml(article)}`;
}

/* 「この記事で分かること」。メタ情報の takeaways を | 区切りで書く。
   読む前に、読んで何が手に入るかを渡すためのブロック。 */
function takeawaysHtml(article) {
  const raw = (article.takeaways || '').trim();
  if (!raw) return '';
  const items = raw
    .split(/[|｜]/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (items.length === 0) return '';
  return `<div class="ak-takeaways">
  <p class="ak-takeaways-title">この記事で分かること</p>
  <ul>
${items.map((x) => `    <li>${escapeHtml(x)}</li>`).join('\n')}
  </ul>
</div>`;
}

/* 読了時間。日本語は1分あたり600字を目安にする。
   本文の文字数から出すので、書き手が数える必要はない。 */
function readingMinutes(content) {
  if (!content) return 0;
  const m = content.match(/<article[^>]*class="[^"]*ak-article[^"]*"[^>]*>([\s\S]*?)<\/article>/);
  if (!m) return 0;
  const text = m[1]
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, '');
  if (!text) return 0;
  return Math.max(1, Math.round(text.length / 600));
}

/* 読み進みを示す上部のバー。残りが見えると、読者は読み進めやすくなる */
function readBarHtml() {
  return `<div id="readBar" aria-hidden="true"></div>
<style>
  #readBar { position:fixed; top:0; left:0; height:3px; width:0; background:${C.brand}; z-index:120; transition:width .08s linear; }
  @media (prefers-reduced-motion: reduce) { #readBar { transition:none; } }
</style>
<script>
(function(){
  // このスクリプトは本文より前に置かれるので、本文が組み上がってから動かす
  if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',start);}else{start();}
  function start(){
  var bar=document.getElementById('readBar');
  var art=document.querySelector('.ak-article');
  if(!bar||!art)return;
  var ticking=false;
  function update(){
    var top=art.offsetTop, h=art.offsetHeight-window.innerHeight;
    var p=h>0?(window.scrollY-top)/h:0;
    bar.style.width=Math.min(100,Math.max(0,p*100))+'%';
    ticking=false;
  }
  function onScroll(){ if(!ticking){ ticking=true; requestAnimationFrame(update); } }
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',onScroll,{passive:true});
  update();
  }
})();
</script>`;
}

/* ---------------- 記事下のブロック ---------------- */

function thumbBoxHtml(article) {
  const img = thumbOf(article);
  if (img) {
    return `<div style="aspect-ratio:1200/630; background:${C.chromeSoft} url('${img}') center/cover no-repeat; border-radius:6px;"></div>`;
  }
  return `<div style="aspect-ratio:1200/630; background:${C.chromeSoft}; border:1px solid ${C.line}; border-radius:6px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:5px; border-bottom:3px solid ${C.brand};"><span style="color:${C.brand}; font-size:0.7em; font-weight:bold; letter-spacing:.1em;">${escapeHtml(article.category)}</span><span style="color:${C.muted}; font-size:0.6em; letter-spacing:.14em;">AKAIUMA</span></div>`;
}

function shortTitle(title) {
  const t = (title || '').replace(new RegExp(`\\s*[|｜]\\s*${SITE.name}.*$`), '');
  const sep = t.search(/[|｜]/);
  return sep > 0 && sep <= 24 ? t.slice(0, sep).trim() : t;
}

function thumbCardHtml(article) {
  return `<a href="${article.permalink}" style="display:block; text-decoration:none; background:#fff; border:1px solid ${C.line}; border-radius:8px; overflow:hidden;">
  ${thumbBoxHtml(article)}
  <div style="padding:11px 13px;">
    <span style="display:block; font-size:0.72em; color:${C.brand}; font-weight:bold; margin-bottom:4px;">${escapeHtml(article.category)}</span>
    <span style="display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; font-size:0.86em; color:${C.ink}; font-weight:bold; line-height:1.55;">${escapeHtml(shortTitle(article.title))}</span>
  </div>
</a>`;
}

function gridHtml(list) {
  return `<div style="display:grid; grid-template-columns:repeat(auto-fill,minmax(148px,1fr)); gap:12px;">
${list.map(thumbCardHtml).join('\n')}
</div>`;
}

function sectionTitle(text) {
  return `<h2 style="font-size:1.05em; color:${C.ink}; font-weight:700; letter-spacing:.02em; margin:0 0 16px; padding:0 0 8px; border-bottom:2px solid ${C.line}; position:relative;"><span style="border-bottom:2px solid ${C.brand}; padding-bottom:8px;">${text}</span></h2>`;
}

function ctaHtml() {
  if (!TOOL_PAGE_READY) return '';
  const prev =
    CTA.previews && CTA.previews.length
      ? `<div style="display:flex; gap:10px; overflow-x:auto; scroll-snap-type:x mandatory; padding:2px 0 14px; -webkit-overflow-scrolling:touch;">
${CTA.previews
  .map(
    (p) => `<figure style="flex:0 0 128px; margin:0; scroll-snap-align:start;">
  <img src="${p.src}" alt="${escapeHtml(p.label)}" loading="lazy" style="width:100%; height:auto; display:block; border:1px solid ${C.line}; border-radius:5px; box-shadow:0 4px 12px rgba(0,0,0,.12);">
  <figcaption style="margin:6px 0 0; font-size:0.68em; color:${C.muted}; text-align:center; line-height:1.4;">${escapeHtml(p.label)}</figcaption>
</figure>`
  )
  .join('\n')}
</div>
<p style="margin:0 0 18px; color:${C.muted}; font-size:0.72em;">← 中身を少しだけ公開しています</p>`
      : '';
  return `<div style="background:${C.brandBg}; border:1px solid ${C.brandBorder}; border-radius:12px; padding:28px 22px; margin:0 0 44px;">
  <img src="${SITE.logoColor}" alt="${SITE.name}" style="height:38px; width:auto; display:block; margin:0 0 16px;">
  <p style="margin:0 0 10px; color:${C.ink}; font-weight:bold; font-size:1.1em; line-height:1.55;">${escapeHtml(CTA.heading)}</p>
  <p style="margin:0 0 16px; color:${C.inkSub}; font-size:0.89em; line-height:1.8;">${escapeHtml(CTA.body)}</p>
${prev}
  <a href="${CTA.url}" style="display:block; background:${C.brand}; color:#fff; text-decoration:none; font-weight:bold; padding:15px; border-radius:8px; font-size:0.98em; text-align:center;">${escapeHtml(CTA.button)}</a>
  <p style="margin:16px 0 0; padding:14px 0 0; border-top:1px solid ${C.brandBorder}; color:${C.muted}; font-size:0.76em; line-height:1.75;">${escapeHtml(CTA.publisher)}</p>
</div>`;
}

function relatedHtml(articles, current) {
  if (!current) return '';
  let list = articles.filter((a) => a.permalink !== current.permalink && a.category === current.category).slice(0, 4);
  if (list.length < 4) {
    const extra = articles.filter(
      (a) => a.permalink !== current.permalink && !list.some((x) => x.permalink === a.permalink)
    );
    list = list.concat(extra.slice(0, 4 - list.length));
  }
  if (list.length === 0) return '';
  return `<section style="margin:0 0 40px;">
${sectionTitle('関連記事')}
${gridHtml(list)}
</section>`;
}

// 初心者記事には、同カテゴリの中級記事への導線を必ず出す
function stepUpHtml(articles, current) {
  if (!current || current.level !== 'beginner') return '';
  let list = articles.filter(
    (a) => a.level === 'intermediate' && a.category === current.category && a.permalink !== current.permalink
  );
  if (list.length === 0) {
    list = articles.filter((a) => a.level === 'intermediate' && a.permalink !== current.permalink);
  }
  if (list.length === 0) return '';
  const items = list
    .slice(0, 3)
    .map(
      (a) =>
        `<li style="margin:0 0 10px;"><a href="${a.permalink}" style="color:${C.brandDark}; font-weight:bold; text-decoration:none; font-size:0.93em; line-height:1.6;">${escapeHtml(shortTitle(a.title))}</a></li>`
    )
    .join('\n');
  return `<section style="margin:0 0 40px; background:#fff; border:1px solid ${C.line}; border-left:4px solid ${C.brand}; border-radius:0; padding:20px 22px;">
  <p style="margin:0 0 4px; color:${C.ink}; font-weight:bold; font-size:0.98em;">次に読むと、もう一段先に進めます</p>
  <p style="margin:0 0 14px; color:${C.muted}; font-size:0.83em; line-height:1.7;">基本ができたあと、実際に詰まりやすいところを扱っています。</p>
  <ul style="margin:0; padding:0 0 0 18px;">
${items}
  </ul>
</section>`;
}

// 丸いチップ。href が null のときはリンクにしない（ページのないタグ用）
function chipHtml(label, count, href) {
  const inner = `${escapeHtml(label)}${count === null ? '' : ` <span style="color:${C.muted};">${count}</span>`}`;
  const base = `display:inline-block; background:${C.chromeSoft}; font-size:0.85em; padding:7px 15px; border-radius:999px; margin:0 8px 8px 0;`;
  if (!href) return `<span style="${base} color:${C.muted};">${inner}</span>`;
  return `<a href="${href}" style="${base} color:${C.ink}; text-decoration:none;">${inner}</a>`;
}

function tagsHtml(articles) {
  const items = CATEGORY_ORDER.map((id) => {
    const name = Object.keys(CATEGORY_TO_ID).find((k) => CATEGORY_TO_ID[k] === id);
    const count = articles.filter((a) => a.category === name).length;
    return chipHtml(name, count, `/${SITE.articlesDir}/#${id}`);
  }).join('\n');
  return `<section style="margin:0 0 40px;">
${sectionTitle('カテゴリから探す')}
<div>
${items}
</div>
</section>`;
}

// 「タグから探す」。記事が1本もないタグは出さない
function tagIndexHtml(articles) {
  const items = TAG_ORDER.map((id) => {
    const name = Object.keys(TAG_TO_ID).find((k) => TAG_TO_ID[k] === id);
    const count = articlesWithTag(articles, name).length;
    if (count === 0) return '';
    return chipHtml(name, count, TAG_PAGE_IDS.has(id) ? `/tag/${id}/` : null);
  }).filter(Boolean).join('\n');
  if (!items) return '';
  return `<section style="margin:0 0 40px;">
${sectionTitle('タグから探す')}
<div>
${items}
</div>
</section>`;
}

// 記事についているタグ。記事下に出す
function articleTagsHtml(article) {
  if (!article || !article.tagList || article.tagList.length === 0) return '';
  const items = article.tagList
    .map((name) => {
      const id = TAG_TO_ID[name];
      return chipHtml(name, null, TAG_PAGE_IDS.has(id) ? `/tag/${id}/` : null);
    })
    .join('\n');
  return `<section style="margin:0 0 40px;">
${sectionTitle('この記事のタグ')}
<div>
${items}
</div>
</section>`;
}

function latestHtml(articles, current) {
  const list = articles.filter((a) => !current || a.permalink !== current.permalink).slice(0, 4);
  if (list.length === 0) return '';
  return `<section style="margin:0 0 40px;">
${sectionTitle('最新記事')}
${gridHtml(list)}
<p style="margin:18px 0 0;"><a href="/${SITE.articlesDir}/" style="color:${C.brand}; font-weight:bold; text-decoration:none; font-size:0.92em;">記事一覧をすべて見る →</a></p>
</section>`;
}

function footerHtml(articles) {
  const A = SITE.articlesDir;
  const cats = CATEGORY_ORDER.map((id) => {
    const name = Object.keys(CATEGORY_TO_ID).find((k) => CATEGORY_TO_ID[k] === id);
    return `<a href="/${A}/#${id}" style="color:${C.muted}; text-decoration:none; font-size:0.86em; display:block; padding:5px 0;">${escapeHtml(name)}</a>`;
  }).join('\n');
  const sns = [
    ['X', 'https://x.com/ec_midd'],
    ['note', 'https://note.com/ecmid'],
  ]
    .map(
      ([n, u]) =>
        `<a href="${u}" target="_blank" rel="noopener" style="color:${C.textOnChrome}; text-decoration:none; font-size:0.8em; border:1px solid ${C.chromeLine}; border-radius:999px; padding:6px 16px;">${n}</a>`
    )
    .join('\n');
  return `<footer style="background:${C.chromeSoft}; color:${C.muted}; border-top:1px solid ${C.chromeLine};">
  <div style="max-width:860px; margin:0 auto; padding:36px 16px 28px;">

    <div style="display:flex; flex-wrap:wrap; gap:28px 40px; margin:0 0 28px;">
      <div style="flex:1 1 200px; min-width:0;">
        <div style="display:flex; align-items:center; gap:10px; margin:0 0 12px;">
          <img src="${SITE.logoColor}" alt="" style="height:30px; width:auto; display:block; flex:0 0 auto;">
          <strong style="font-size:1.05em; font-weight:700; color:${C.ink}; letter-spacing:.04em;">${SITE.name}</strong>
        </div>
        <p style="margin:0; font-size:0.84em; line-height:1.85; color:${C.muted};">${escapeHtml(SITE.description)}</p>
      </div>
      <div style="flex:0 1 130px;">
        <p style="margin:0 0 8px; color:${C.ink}; font-size:0.8em; font-weight:bold; letter-spacing:.06em;">カテゴリ</p>
${cats}
      </div>
      <div style="flex:0 1 130px;">
        <p style="margin:0 0 8px; color:${C.ink}; font-size:0.8em; font-weight:bold; letter-spacing:.06em;">サイト情報</p>
        <a href="/" style="color:${C.muted}; text-decoration:none; font-size:0.86em; display:block; padding:5px 0;">ホーム</a>
        <a href="/${A}/" style="color:${C.muted}; text-decoration:none; font-size:0.86em; display:block; padding:5px 0;">記事一覧</a>
        <a href="/about/" style="color:${C.muted}; text-decoration:none; font-size:0.86em; display:block; padding:5px 0;">このサイトについて</a>
        ${TOOL_PAGE_READY ? `<a href="/tool/" style="color:${C.muted}; text-decoration:none; font-size:0.86em; display:block; padding:5px 0;">ツール</a>` : ''}
      </div>
    </div>

    <div style="display:flex; flex-wrap:wrap; gap:10px; margin:0 0 26px;">
${sns}
    </div>

    <div style="border-top:1px solid ${C.chromeLine}; padding-top:20px;">
      <p style="margin:0 0 10px; color:${C.muted}; font-size:0.78em; line-height:1.85;">本サイトの記事は情報提供を目的としたものです。掲載内容は執筆時点の公表資料にもとづきます。記載の手数料・料金・仕様は変更されることがあるため、実際の判断は各社の公式情報をご確認のうえ、ご自身の責任で行ってください。収益を保証するものではありません。</p>
      <p style="margin:0; color:${C.muted}; font-size:0.78em;">&copy; ${new Date().getFullYear()} ${SITE.name}</p>
    </div>

  </div>
</footer>`;
}

function belowHtml(articles, current) {
  return `<div style="background:${C.bgSoft}; border-top:1px solid ${C.line};"><div style="max-width:860px; margin:0 auto; padding:36px 16px 24px;">
${articleTagsHtml(current)}
${stepUpHtml(articles, current)}
${ctaHtml()}
${relatedHtml(articles, current)}
${tagsHtml(articles)}
${tagIndexHtml(articles)}
${latestHtml(articles, current)}
</div></div>
${footerHtml(articles)}`;
}

function adHtml() {
  if (!TOOL_PAGE_READY) return '';
  return `<div style="border:1px solid ${C.line}; border-radius:8px; padding:18px; margin:28px 0; background:${C.bgSoft};">
  <span style="display:inline-block; font-size:0.7em; color:${C.muted}; border:1px solid ${C.chromeLine}; border-radius:3px; padding:1px 6px; margin-bottom:10px;">${AD_SLOT.label}</span>
  ${AD_SLOT.html}
</div>`;
}

/* ---------------- スライダー（トップページ） ---------------- */

function sliderHtml(articles) {
  const picked = FEATURED_SLUGS.map((s) => articles.find((a) => slugOf(a.permalink) === s)).filter(Boolean);
  const list = picked.length > 0 ? picked : articles.slice(0, 5);
  if (list.length === 0) return '';
  const slides = list
    .map(
      (a) => `<div style="flex:0 0 260px; scroll-snap-align:start;">
${thumbCardHtml(a)}
</div>`
    )
    .join('\n');
  return `<div style="display:flex; gap:16px; overflow-x:auto; scroll-snap-type:x mandatory; padding:4px 0 16px; -webkit-overflow-scrolling:touch;">
${slides}
</div>
<p style="margin:0; color:${C.muted}; font-size:0.8em;">← 横にスクロールできます</p>`;
}

/* ---------------- 共通ブロックの一括反映 ---------------- */

function collectHtmlFiles(dir, acc) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (d.name.startsWith('.') || d.name === 'node_modules' || d.name === 'assets') continue;
    const p = path.join(dir, d.name);
    if (d.isDirectory()) collectHtmlFiles(p, acc);
    else if (d.name.endsWith('.html')) acc.push(p);
  }
  return acc;
}

/* ===== 記事本文中への自動挿入（目次・広告枠） ===== */

function getBodyRange(html) {
  const artRe = /<(article|div|section)\b[^>]*class=["'][^"']*\bak-article\b[^"']*["'][^>]*>/i;
  const m = html.match(artRe);
  if (!m) return null;
  const start = m.index + m[0].length;
  let depth = 1;
  const scan = new RegExp(`<${m[1]}\\b[^>]*>|</${m[1]}\\s*>`, 'gi');
  scan.lastIndex = start;
  let s;
  while ((s = scan.exec(html)) !== null) {
    if (s[0][1] === '/') { depth--; if (depth === 0) return { start, end: s.index }; }
    else depth++;
  }
  return { start, end: html.length };
}

function autoRanges(html) {
  const ranges = [];
  const re = /<!--\s*AUTO:([A-Za-z0-9_]+):START\s*-->/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const endRe = new RegExp('<!--\\s*AUTO:' + m[1] + ':END\\s*-->', 'i');
    const em = html.slice(m.index).match(endRe);
    ranges.push({ start: m.index, end: m.index + (em ? em.index + em[0].length : 0) });
  }
  return ranges;
}

function insideAuto(ranges, i) {
  return ranges.some((r) => i >= r.start && i < r.end);
}

function stripAutoBlock(html, name) {
  const re = new RegExp(
    `\\n?[ \\t]*<!--\\s*AUTO:${name}:START\\s*-->[\\s\\S]*?<!--\\s*AUTO:${name}:END\\s*-->[ \\t]*`,
    'gi'
  );
  return html.replace(re, '');
}

function findH2s(html) {
  const range = getBodyRange(html);
  if (!range) return [];
  const auto = autoRanges(html);
  const re = /<h2\b([^>]*)>([\s\S]*?)<\/h2\s*>/gi;
  re.lastIndex = range.start;
  const list = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    if (m.index >= range.end) break;
    if (insideAuto(auto, m.index)) continue;
    const attrs = m[1] || '';
    const idM = attrs.match(/\bid=["']([^"']+)["']/i);
    list.push({
      start: m.index,
      end: m.index + m[0].length,
      attrs,
      id: idM ? idM[1] : null,
      text: m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(),
      inner: m[2],
    });
  }
  return list;
}

function tocBlockHtml(items) {
  const li = items
    .map((it) => `    <li><a href="#${it.id}">${escapeHtml(it.text)}</a></li>`)
    .join('\n');
  return `<!-- AUTO:TOC:START -->
<nav class="ak-toc" aria-label="目次">
  <p class="ak-toc-title">目次</p>
  <ol>
${li}
  </ol>
</nav>
<!-- AUTO:TOC:END -->`;
}

function adBlockHtml() {
  return `<!-- AUTO:AD:START -->
<div class="ak-ad">
  <span class="ak-ad-label">${escapeHtml(AD_SLOT.label)}</span>
${AD_SLOT.html}
</div>
<!-- AUTO:AD:END -->`;
}

function applyInArticleBlocks(html, file) {
  let out = stripAutoBlock(stripAutoBlock(html, 'TOC'), 'AD');

  // テーブルの横スクロール案内を入れ直す（毎回消してから挿入するので冪等）
  out = out.replace(/[ \t]*<p class="ak-table-hint">[\s\S]*?<\/p>\s*\n?/g, '');
  out = out.replace(
    /(<div class="ak-table-wrap">)/g,
    '<p class="ak-table-hint">← 横にスクロールできます →</p>\n$1'
  );

  let h2s = findH2s(out);
  if (h2s.length === 0) return out;
  const noAd = NO_AD_PATH.test(file || '');

  if (h2s.length >= TOC_MIN_H2) {
    for (let i = h2s.length - 1; i >= 0; i--) {
      const h = h2s[i];
      if (h.id) continue;
      const newTag = `<h2${h.attrs} id="h2-${i + 1}">${h.inner}</h2>`;
      out = out.slice(0, h.start) + newTag + out.slice(h.end);
    }
  }

  const items = findH2s(out);
  if (!noAd && items.length >= AD_MIN_H2 && AD_SLOT && AD_SLOT.html) {
    const target = items[AD_BEFORE_NTH_H2 - 1];
    if (target) {
      out = out.slice(0, target.start) + adBlockHtml() + '\n' + out.slice(target.start);
    }
  }

  const items2 = findH2s(out);
  if (items2.length >= TOC_MIN_H2) {
    const withId = items2.filter((i) => i.id);
    if (withId.length >= TOC_MIN_H2) {
      out = out.slice(0, items2[0].start) + tocBlockHtml(withId) + '\n' + out.slice(items2[0].start);
    }
  }

  return out;
}

function applyCommonBlocks(articles) {
  const files = collectHtmlFiles(ROOT, []);
  let count = 0;
  for (const file of files) {
    let content = fs.readFileSync(file, 'utf-8');
    const before = content;
    content = applyHeadTags(content);
    if (
      !hasMarker(content, 'HEADER') &&
      !hasMarker(content, 'BELOW') &&
      !hasMarker(content, 'AD') &&
      !hasMarker(content, 'ARTICLEHEAD')
    ) {
      if (content !== before) fs.writeFileSync(file, content);
      continue;
    }

    const info = extractMeta(content);
    const current = info && info.permalink ? articles.find((a) => a.permalink === info.permalink) : null;
    if (current && info) current.disclosure = info.disclosure || current.disclosure;

    content = applyInArticleBlocks(content, file);

    if (hasMarker(content, 'ANNOUNCE')) {
      content = replaceBetweenMarkers(content, 'ANNOUNCE', announceHtml(), true);
    }
    if (hasMarker(content, 'HEADER')) {
      const isTop = /(^|\/)index\.html$/.test(file) && !new RegExp(`${SITE.articlesDir}|about|tool|lp\\/`).test(file);
      const parts = isTop
        ? [headerHtml(), articleSchemaHtml(current)]
        : [headerHtml(), announceHtml(), articleSchemaHtml(current)];
      content = replaceBetweenMarkers(content, 'HEADER', parts.filter(Boolean).join('\n'), true);
    }
    if (hasMarker(content, 'BELOW')) {
      content = replaceBetweenMarkers(content, 'BELOW', belowHtml(articles, current), true);
    }
    if (hasMarker(content, 'AD')) {
      content = replaceBetweenMarkers(content, 'AD', adHtml(), true);
    }
    if (hasMarker(content, 'ARTICLEHEAD')) {
      content = replaceBetweenMarkers(content, 'ARTICLEHEAD', articleHeadHtml(current, content), true);
    }
    fs.writeFileSync(file, content);
    count++;
  }
  console.log(`共通ブロック反映: ${count}ファイル`);
}

/* ---------------- 一覧・サイトマップ ---------------- */

function updateArticlesIndex(articles) {
  if (!fs.existsSync(ARTICLES_INDEX)) return;
  let content = fs.readFileSync(ARTICLES_INDEX, 'utf-8');
  for (const catId of CATEGORY_ORDER) {
    const catArticles = articles.filter((a) => CATEGORY_TO_ID[a.category] === catId);
    content = replaceBetweenMarkers(content, catId, categoryBlockHtml(catArticles));
    const countRegex = new RegExp(`(<span id="count-${catId}">)[^<]*(</span>)`);
    content = content.replace(countRegex, `$1${catArticles.length}$2`);
  }
  fs.writeFileSync(ARTICLES_INDEX, content);
}

function updateTopPage(articles) {
  if (!fs.existsSync(TOP_INDEX)) return;
  let content = fs.readFileSync(TOP_INDEX, 'utf-8');
  const latest = articles.slice(0, 5);
  content = replaceBetweenMarkers(content, 'latest', latest.map(cardHtml).join('\n\n'));
  if (hasMarker(content, 'SLIDER')) {
    content = replaceBetweenMarkers(content, 'SLIDER', sliderHtml(articles), true);
  }
  fs.writeFileSync(TOP_INDEX, content);
}

function updateSearchIndex(articles) {
  const data = articles.map((a) => ({
    t: shortTitle(a.title),
    m: a.meta,
    c: a.category,
    g: (a.tagList || []).join(' '),
    l: a.level || '',
    u: a.permalink,
  }));
  fs.writeFileSync(SEARCH_INDEX, JSON.stringify(data));
  console.log(`検索インデックス生成: ${data.length}件`);
}

// ページを作るタグを先に決める。記事下のタグをリンクにするかがこれで決まるため、
// 実際にページを書き出す前に確定させておく必要がある
function computeTagPageIds(articles) {
  const ids = new Set();
  for (const id of TAG_ORDER) {
    const name = Object.keys(TAG_TO_ID).find((k) => TAG_TO_ID[k] === id);
    if (articlesWithTag(articles, name).length >= TAG_MIN_ARTICLES) ids.add(id);
  }
  return ids;
}

function tagPageHtml(name, id, list, allArticles) {
  const title = `${name}の記事一覧｜${SITE.name}`;
  const desc = `「${name}」のタグがついた記事${list.length}件の一覧。${SITE.tagline}。`;
  const url = `${SITE_URL}/tag/${id}/`;
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}/og-default.png">
<meta property="og:site_name" content="${SITE.name}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
${headTagsHtml(null)}
</head>
<body>

${headerHtml()}

<div class="hero">
  <div class="hero-rule"></div>
  <h1>${escapeHtml(name)}</h1>
  <p>「${escapeHtml(name)}」のタグがついた記事${list.length}件です。</p>
</div>

<div class="section">
${list.map(cardHtml).join('\n')}
<p style="margin:24px 0 0;"><a href="/${SITE.articlesDir}/" style="color:${C.brand}; font-weight:bold; text-decoration:none; font-size:0.92em;">記事一覧をすべて見る →</a></p>
</div>

${footerHtml(allArticles)}

</body>
</html>
`;
}

function writeTagPages(articles) {
  const wanted = new Map();
  for (const id of TAG_PAGE_IDS) {
    const name = Object.keys(TAG_TO_ID).find((k) => TAG_TO_ID[k] === id);
    wanted.set(id, articlesWithTag(articles, name));
  }
  if (wanted.size === 0) {
    if (fs.existsSync(TAG_DIR)) fs.rmSync(TAG_DIR, { recursive: true });
    console.log('タグページ生成: 0件');
    return;
  }
  fs.mkdirSync(TAG_DIR, { recursive: true });
  // 本数が減ってページを作らなくなったタグの残骸を消す
  for (const d of fs.readdirSync(TAG_DIR, { withFileTypes: true })) {
    if (d.isDirectory() && !wanted.has(d.name)) {
      fs.rmSync(path.join(TAG_DIR, d.name), { recursive: true });
    }
  }
  for (const [id, list] of wanted) {
    const name = Object.keys(TAG_TO_ID).find((k) => TAG_TO_ID[k] === id);
    const dir = path.join(TAG_DIR, id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), tagPageHtml(name, id, list, articles));
  }
  console.log(`タグページ生成: ${wanted.size}件`);
}

function writeRobots() {
  const body = `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
  fs.writeFileSync(ROBOTS, body);
}

function updateSitemap(articles) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [];
  urls.push({ loc: `${SITE_URL}/`, lastmod: today });
  urls.push({ loc: `${SITE_URL}/about/`, lastmod: today });
  urls.push({ loc: `${SITE_URL}/${SITE.articlesDir}/`, lastmod: today });
  for (const a of articles) {
    urls.push({ loc: `${SITE_URL}${a.permalink}`, lastmod: a.updated || a.published || today });
  }
  for (const id of TAG_PAGE_IDS) {
    urls.push({ loc: `${SITE_URL}/tag/${id}/`, lastmod: today });
  }
  const body = urls
    .map((u) => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n  </url>`)
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
  fs.writeFileSync(SITEMAP, xml);
}

// level 別の本数を出す。3ヶ月後の方針判断はここを見ます
function reportLevels(articles) {
  const beg = articles.filter((a) => a.level === 'beginner').length;
  const int = articles.filter((a) => a.level === 'intermediate').length;
  const none = articles.length - beg - int;
  console.log(`level内訳: 初心者${beg}件 / 中級${int}件${none ? ` / 未設定${none}件` : ''}`);
}

function main() {
  const articles = loadArticles();
  TAG_PAGE_IDS = computeTagPageIds(articles);
  updateArticlesIndex(articles);
  updateTopPage(articles);
  updateSearchIndex(articles);
  applyCommonBlocks(articles);
  writeTagPages(articles);
  updateSitemap(articles);
  writeRobots();
  reportLevels(articles);
  console.log(`サイト生成完了:記事${articles.length}件を反映しました`);
}

main();
