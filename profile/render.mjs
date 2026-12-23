import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const sharpModule = await import('sharp').catch(() => null);
const sharp = sharpModule?.default;
const simpleIcons = await import('simple-icons').catch(() => ({}));

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));

let live = null;
try {
  live = JSON.parse(await readFile(join(here, 'data/github.json'), 'utf8'));
} catch {}

const sample = !live;
const stats = live?.stats ?? config.sampleData.stats;
const languages = live?.languages?.length
  ? live.languages.slice(0, 5).map(x => ({ ...x, color: x.color || '#94A3B8' }))
  : config.sampleData.languages;
const streak = live?.streak ?? config.sampleData.streak;
const contributions = live?.contributions?.days ?? makeSampleDays();
const projects = config.projects ?? [];
const links = config.links ?? [];

// Lavender & Grey/Silver theme palettes (Light + Dark)
const themes = {
  light: {
    name: 'light',
    bg: '#F7F7FA',
    surface: '#EFEEF5',
    border: '#D6D4E3',
    text: '#1B1B24',
    muted: '#646677',
    accent: '#7C5CD6',
    accentSoft: '#A998E0',
    accentRing: '#B8AAE8',
    squares: ['#E7E6EE', '#D1C9EB', '#A998E0', '#7C5CD6', '#5639B3'],
    statusDot: '#16A34A',
    statusBg: '#EAF7EF',
    statusBorder: '#BBE5CA',
    statusText: '#166534',
    chipBg: '#ECE9F8',
    chipBorder: '#D4CCF0',
    chipText: '#4D369E',
    divider: '#DEDCE8'
  },
  dark: {
    name: 'dark',
    bg: '#111116',
    surface: '#191822',
    border: '#2E2D3D',
    text: '#F1F2F6',
    muted: '#9CA3AF',
    accent: '#B79CED',
    accentSoft: '#8B6CE8',
    accentRing: '#7C62CC',
    squares: ['#1E1E28', '#332E4D', '#5A4D88', '#8B6CE8', '#C4B5FD'],
    statusDot: '#22C55E',
    statusBg: '#13261B',
    statusBorder: '#1E462E',
    statusText: '#86EFAC',
    chipBg: '#1E1B2E',
    chipBorder: '#352F52',
    chipText: '#D2C4FA',
    divider: '#252432'
  }
};

// Map live language colors smoothly onto lavender & silver spectrum for visual cohesion?
// Keep official GitHub colors muted cleanly or use custom theme-matched palette when sample
const langColorMap = {
  Python: '#9B87F5',
  TypeScript: '#7C93E8',
  JavaScript: '#CBD5E1',
  HTML: '#A5B4FC',
  CSS: '#8B6CE8',
  Shell: '#94A3B8',
  Kotlin: '#B79CED',
  C: '#9CA3AF',
  'C++': '#A8A2D1',
  Java: '#B4A7D6',
  Rust: '#94A3B8',
  Go: '#A5B4FC'
};

const W = 1280;
const HALF = 630;
const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fmt = n => Number(n).toFixed(1).replace(/\.0$/, '');

const sampleBadge = (t, width) => {
  if (!sample) return '';
  const x = width - 38;
  return `<g><rect x="${x - 104}" y="22" width="104" height="22" rx="6" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/><text x="${x - 52}" y="37" text-anchor="middle" class="sample">SAMPLE DATA</text></g>`;
};

const css = (t, fontData = '') => `<style>${fontData ? `@font-face{font-family:JetBrains;src:url(data:font/ttf;base64,${fontData}) format('truetype');font-weight:400 700}` : ''}
*{box-sizing:border-box}text{font-family:${fontData ? 'JetBrains,' : ''}'JetBrains Mono','SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;fill:${t.text}}.muted{fill:${t.muted}}.sample{font-size:10px;letter-spacing:1.1px;fill:${t.chipText};font-weight:600}.title{font-size:17px;font-weight:700;letter-spacing:1.2px}.lead{font-size:16px;font-weight:600}.small{font-size:13.5px}.tiny{font-size:11px;letter-spacing:.3px}.micro{font-size:10px;letter-spacing:.8px}.kpi{font-size:28px;font-weight:700}.accent{fill:${t.accent}}
@keyframes draw{from{stroke-dashoffset:290}to{stroke-dashoffset:0}}
@keyframes pop{0%,6%{opacity:.15;transform:scale(.45)}14%,82%{opacity:1;transform:scale(1)}92%,100%{opacity:.15;transform:scale(.45)}}
@keyframes pulse{0%,100%{opacity:.95}50%{opacity:.4}}
@keyframes sweep{0%,14%{transform:translateX(-260px);opacity:0}26%,72%{opacity:.48}84%,100%{transform:translateX(840px);opacity:0}}
@keyframes flip{0%,8%{opacity:0;transform:scale(.92)}18%,82%{opacity:1;transform:scale(1)}92%,100%{opacity:0;transform:scale(.92)}}
@keyframes drop{0%,8%{opacity:0;transform:translateY(-18px)}20%,82%{opacity:1;transform:translateY(0)}92%,100%{opacity:0;transform:translateY(14px)}}
.pop{transform-box:fill-box;transform-origin:center;animation:pop 12s infinite both}
.softpop{animation:pulse 4.5s ease-in-out infinite}
.flip{transform-box:fill-box;transform-origin:center;animation:flip 12s infinite both}
.drop{animation:drop 12s infinite both}
.sweep{animation:sweep 12s infinite linear;pointer-events:none}
.branch{stroke-dasharray:5 6;stroke-dashoffset:290;animation:draw 12s infinite both}
@media(prefers-reduced-motion:reduce){.pop,.softpop,.flip,.drop,.sweep,.branch{animation:none!important;opacity:1!important;transform:none!important;stroke-dashoffset:0!important}}</style>`;

const base = (w, h, t, content, fontData = '', id = 'card') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${css(t, fontData)}<clipPath id="${id}"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18"/></clipPath></defs><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${t.bg}" stroke="${t.border}" stroke-width="2"/><g clip-path="url(#${id})">${content}</g></svg>`;

const sq = (x, y, s, fill, rx = 2.5, cls = '', delay = 0) =>
  `<rect${cls ? ` class="${cls}"` : ''}${cls && delay ? ` style="animation-delay:${fmt(delay)}s"` : ''} x="${fmt(x)}" y="${fmt(y)}" width="${fmt(s)}" height="${fmt(s)}" rx="${rx}" fill="${fill}"/>`;

const txt = (x, y, s, cls = '', extra = '') =>
  `<text x="${fmt(x)}" y="${fmt(y)}"${cls ? ` class="${cls}"` : ''}${extra ? ` ${extra}` : ''}>${esc(s)}</text>`;

// Fixed font lookup: checks profile/assets/ first, then repo root.
// Only embeds font when subset-font succeeds so SVGs stay tiny instead of embedding 457 KB raw TTFs.
async function getFontData(chars) {
  const candidates = [join(here, config.font), join(root, config.font)];
  let buf;
  for (const p of candidates) {
    try {
      buf = await readFile(p);
      break;
    } catch {}
  }
  if (!buf) return '';
  try {
    const mod = await import('subset-font');
    const fn = mod.default ?? mod;
    const unique = [...new Set(chars)].join('');
    const subset = await fn(buf, unique, { targetFormat: 'truetype' });
    return Buffer.from(subset).toString('base64');
  } catch {
    return '';
  }
}

// Complete 5×7 dot-matrix glyph map for A-Z, 0-9 and punctuation
const GLYPHS = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  6: ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000']
};

async function avatarSquares() {
  const photo = resolve(here, config.photo);
  const N = config.avatar?.grid ?? 46;
  const out = [];
  try {
    await access(photo);
    if (!sharp) throw new Error('sharp is not installed');
    let img = sharp(photo).removeAlpha();
    if (config.avatar?.crop) img = img.extract(config.avatar.crop);
    if (config.avatar?.grayscale) img = img.grayscale();
    if (config.avatar?.contrast && config.avatar.contrast !== 1) {
      const a = config.avatar.contrast;
      img = img.linear(a, -(128 * a) + 128);
    }
    const { data, info } = await img.resize(N, N, { fit: 'cover', kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true });
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = (y * N + x) * info.channels;
        const r = (x + 0.5 - N / 2) ** 2 + (y + 0.5 - N / 2) ** 2;
        if (config.avatar?.circle && r > (N / 2) ** 2) continue;
        const cr = data[i];
        const cg = info.channels >= 3 ? data[i + 1] : cr;
        const cb = info.channels >= 3 ? data[i + 2] : cr;
        out.push({ x, y, rgb: [cr, cg, cb] });
      }
    }
    return out;
  } catch {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if ((x + 0.5 - N / 2) ** 2 + (y + 0.5 - N / 2) ** 2 > (N / 2) ** 2) continue;
        const v = 90 + ((x * 7 + y * 13) % 90);
        out.push({ x, y, rgb: [v, v - 4, v + 12] });
      }
    }
    return out;
  }
}

const avatar = await avatarSquares();
const toHex = ([r, g, b]) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

// Clean custom SVG marks for icons not always present in simple-icons v15
function findSimpleIcon(candidates) {
  for (const key of candidates) {
    if (simpleIcons[key]?.path) return simpleIcons[key].path;
  }
  return null;
}

const STACK_ICON_MAP = {
  Python: ['siPython'],
  TypeScript: ['siTypescript'],
  JavaScript: ['siJavascript'],
  React: ['siReact'],
  'Node.js': ['siNodedotjs'],
  MongoDB: ['siMongodb'],
  MySQL: ['siMysql'],
  HTML5: ['siHtml5'],
  CSS3: ['siCss', 'siCss3'],
  Linux: ['siLinux'],
  Git: ['siGit'],
  GitHub: ['siGithub'],
  'Discord.py': ['siDiscord'],
  Discord: ['siDiscord'],
  Vercel: ['siVercel'],
  'VS Code': [],
  Shell: ['siGnubash']
};

function renderTechMark(name, cx, cy, size, fill) {
  const path = findSimpleIcon(STACK_ICON_MAP[name] ?? []);
  if (path) {
    const s = name === 'MySQL' ? size * 1.25 : size;
    const scale = s / 24;
    return `<path d="${path}" transform="translate(${fmt(cx - s / 2)} ${fmt(cy - s / 2)}) scale(${scale.toFixed(3)})" fill="${fill}"/>`;
  }
  if (name === 'VS Code') {
    const x = cx - size / 2;
    const y = cy - size / 2;
    const sc = size / 24;
    return `<path d="M17.583 2.043a1.5 1.5 0 0 0-1.061.44L8.69 10.314 4.21 6.91a1.05 1.05 0 0 0-1.34.09L1.6 8.15a1.05 1.05 0 0 0 0 1.55L5.22 12l-3.62 2.3a1.05 1.05 0 0 0 0 1.55l1.27 1.15a1.05 1.05 0 0 0 1.34.09l4.48-3.404 7.832 7.831a1.5 1.5 0 0 0 1.716.292l3.46-1.664A1.5 1.5 0 0 0 22.5 18.74V5.26a1.5 1.5 0 0 0-.802-1.326l-3.46-1.664a1.5 1.5 0 0 0-.655-.227zM17 7.12v9.76L11.12 12 17 7.12z" transform="translate(${fmt(x)} ${fmt(y)}) scale(${sc.toFixed(3)})" fill="${fill}"/>`;
  }
  if (name === 'Shell') {
    return `<text x="${fmt(cx)}" y="${fmt(cy + 5)}" text-anchor="middle" font-size="14" font-weight="700" fill="${fill}">&gt;_</text>`;
  }
  return `<rect x="${fmt(cx - 10)}" y="${fmt(cy - 10)}" width="20" height="20" rx="5" fill="none" stroke="${fill}" stroke-width="2"/><text x="${fmt(cx)}" y="${fmt(cy + 4)}" text-anchor="middle" font-size="11" font-weight="700" fill="${fill}">${esc(name.slice(0, 1).toUpperCase())}</text>`;
}

function headerCard(t, fontData) {
  let g = '';
  const AN = config.avatar?.grid ?? 46;
  const SIZE = 316;
  const CX = 58 + SIZE / 2;
  const CY = 48 + SIZE / 2;
  const CELL = SIZE / AN;

  // Subtle decorative background pixel grid dots on right side
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 16; col++) {
      if ((row * 7 + col * 11) % 13 === 0) {
        g += sq(424 + col * 51, 38 + row * 36, 5, t.squares[0], 1.5);
      }
    }
  }

  // Subtle lavender halo ring around the circular monochrome square-mosaic avatar
  g += `<circle cx="${fmt(CX)}" cy="${fmt(CY)}" r="${fmt(SIZE / 2 + 8)}" fill="none" stroke="${t.accentRing}" stroke-width="1.5" stroke-dasharray="4 6" opacity="0.75"/>`;
  g += `<circle cx="${fmt(CX)}" cy="${fmt(CY)}" r="${fmt(SIZE / 2 + 2)}" fill="none" stroke="${t.border}" stroke-width="1"/>`;

  // Circular square-mosaic avatar from Haruki.jpg (subtle wave delay, readable silver-grey pixels)
  avatar.forEach(p => {
    const hex = toHex(p.rgb);
    const delay = (p.x * 0.012 + p.y * 0.018) % 0.9;
    g += sq(58 + p.x * CELL, 48 + p.y * CELL, CELL * 0.88, hex, 1.4, delay > 0.72 ? 'softpop' : '', delay);
  });

  // Bold 5×7 dot-matrix banner name ("HARUKI")
  const name = (config.displayName ?? config.githubUsername).toUpperCase();
  const cell = name.length <= 7 ? 16 : name.length <= 10 ? 12 : 10;
  const step = cell * 6.1;
  const startX = 432;
  const startY = 82;
  const bannerWidth = Math.max(0, name.length * step - cell * 1.1);

  let gx = startX;
  for (const ch of name) {
    const rows = GLYPHS[ch] ?? GLYPHS[' '];
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 5; x++) {
        const on = rows[y][x] === '1';
        const dim = (Math.floor((gx + x * cell) / cell) + y * 3) % 5 > 2 ? t.squares[0] : t.squares[1];
        const fill = on ? t.accent : dim;
        const d = ((gx - startX) / 260) + y * 0.03;
        g += sq(gx + x * cell, startY + y * cell, cell * 0.82, fill, cell * 0.2, on ? 'pop' : '', on ? d : 0);
      }
    }
    gx += step;
  }

  // Glossy lavender light sweep across the banner
  g += `<defs><linearGradient id="shine"><stop offset="0" stop-color="${t.bg}" stop-opacity="0"/><stop offset=".5" stop-color="${t.accent}" stop-opacity=".42"/><stop offset="1" stop-color="${t.bg}" stop-opacity="0"/></linearGradient></defs>`;
  g += `<rect class="sweep" x="${startX - 40}" y="${startY - 12}" width="180" height="${cell * 7 + 24}" fill="url(#shine)" clip-path="url(#bannerClip)"/>`;
  g += `<defs><clipPath id="bannerClip"><rect x="${startX - 6}" y="${startY - 6}" width="${fmt(bannerWidth + 24)}" height="${cell * 7 + 12}" rx="6"/></clipPath></defs>`;

  // Identity lines
  g += txt(432, 240, `${config.fullName}  ·  ${config.degree}`, 'lead');
  (config.roleLines ?? []).slice(0, 2).forEach((line, i) => {
    g += txt(432, 274 + i * 23, line, 'small muted');
  });

  // Status badge + focus chips
  let chipX = 432;
  const chipY = 326;
  const statusText = config.status ?? 'OPEN FOR COLLABORATION';
  const statusW = statusText.length * 6.2 + 40;
  g += `<rect x="${chipX}" y="${chipY}" width="${fmt(statusW)}" height="28" rx="7" fill="${t.statusBg}" stroke="${t.statusBorder}" stroke-width="1.2"/>`;
  g += `<circle cx="${chipX + 15}" cy="${chipY + 14}" r="4" fill="${t.statusDot}" class="softpop"/>`;
  g += `<text x="${chipX + 27}" y="${chipY + 18}" class="micro" style="fill:${t.statusText};font-weight:700">${esc(statusText)}</text>`;
  chipX += statusW + 10;

  for (const chip of (config.focusChips ?? []).slice(0, 4)) {
    const w = chip.length * 7.2 + 22;
    if (chipX + w > W - 36) break;
    g += `<rect x="${fmt(chipX)}" y="${chipY}" width="${fmt(w)}" height="28" rx="7" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>`;
    g += `<text x="${fmt(chipX + w / 2)}" y="${chipY + 18}" text-anchor="middle" class="micro" style="fill:${t.chipText};font-weight:600">${esc(chip)}</text>`;
    chipX += w + 8;
  }

  // Properly padded bottom caption (no edge clipping!)
  g += txt(58, 396, `@${config.githubUsername}  /  SQUARES • ${config.displayName}`, 'micro muted');
  g += txt(W - 42, 396, 'LAVENDER & SILVER EDITION', 'micro muted', 'text-anchor="end"');

  return base(W, 420, t, g, fontData, 'hc');
}

function aboutCard(t, fontData) {
  let g = txt(38, 52, '01 / ABOUT · GIT LOG', 'title');
  g += txt(W - 38, 52, `branch: main  •  ${config.fullName}`, 'micro muted', 'text-anchor="end"');
  g += `<line x1="38" y1="68" x2="${W - 38}" y2="68" stroke="${t.divider}" stroke-width="1"/>`;
  g += `<path class="branch" d="M62 104 V 330" stroke="${t.accent}" stroke-width="2.5" stroke-linecap="round"/>`;

  config.about.slice(0, 4).forEach((entry, i) => {
    const y = 114 + i * 68;
    const hash = Array.from(entry.message)
      .reduce((h, c) => ((h * 31 + c.charCodeAt(0)) >>> 0), 17 + i * 97)
      .toString(16)
      .padStart(7, '0')
      .slice(0, 7);
    const delay = i * 0.45;
    g += `<circle cx="62" cy="${y - 4}" r="7" fill="${t.bg}" stroke="${t.accent}" stroke-width="2.5" class="pop" style="animation-delay:${fmt(delay)}s"/>`;
    if (i === 0) {
      g += `<circle cx="62" cy="${y - 4}" r="3" fill="${t.accent}" class="softpop"/>`;
    }
    g += `<rect x="86" y="${y - 16}" width="72" height="22" rx="5" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>`;
    g += `<text x="122" y="${y - 1}" text-anchor="middle" class="tiny" style="fill:${t.chipText};font-weight:600">${hash}</text>`;
    g += txt(176, y, entry.message, 'small');
    const metaLabel = entry.meta + (i === 0 ? '   (HEAD -> main)' : '');
    g += `<text x="176" y="${y + 22}" class="micro ${i === 0 ? 'accent' : 'muted'}">${esc(metaLabel)}</text>`;
  });

  // Decorative mini commit squares on right
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const idx = (r + c) % 5;
      g += sq(1110 + c * 32, 114 + r * 58, 20, t.squares[idx], 4, 'pop', (r * 4 + c) * 0.12);
    }
  }

  return base(W, 376, t, g, fontData, 'ac');
}

function stackCard(t, fontData) {
  let g = txt(38, 52, '02 / STACK · TOOLBOX', 'title');
  g += txt(W - 38, 52, `${Math.min(16, config.stack.length)} TECHNOLOGIES`, 'micro muted', 'text-anchor="end"');
  g += `<line x1="38" y1="68" x2="${W - 38}" y2="68" stroke="${t.divider}" stroke-width="1"/>`;

  const cols = 8;
  const tileW = 142;
  const tileH = 104;
  const startX = 46;
  const startY = 92;
  const gapX = 10;
  const gapY = 18;

  config.stack.slice(0, 16).forEach((name, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const cx = x + tileW / 2;
    const cy = y + 40;
    const delay = i * 0.14;

    g += `<g class="flip" style="animation-delay:${fmt(delay)}s">`;
    g += `<rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${t.surface}" stroke="${t.border}" stroke-width="1.2"/>`;
    g += `<rect x="${fmt(cx - 24)}" y="${fmt(cy - 24)}" width="48" height="48" rx="10" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>`;
    g += renderTechMark(name, cx, cy, 24, t.accent);
    g += `<text x="${fmt(cx)}" y="${y + 85}" text-anchor="middle" class="tiny" style="font-weight:600">${esc(name.slice(0, 13))}</text>`;
    g += `</g>`;
  });

  return base(W, 344, t, g, fontData, 'stc');
}

function statsCard(t, fontData) {
  let g = txt(36, 48, '03 / GITHUB · ACTIVITY', 'title') + sampleBadge(t, HALF);
  g += `<line x1="36" y1="64" x2="${HALF - 36}" y2="64" stroke="${t.divider}" stroke-width="1"/>`;

  const items = [
    ['COMMITS', stats.commits],
    ['PULLS', stats.pullRequests],
    ['ISSUES', stats.issues],
    ['STARS', stats.stars],
    ['REPOS', stats.repos]
  ];
  const max = Math.max(1, ...items.map(x => x[1]));
  const baseline = 292;
  const barW = 76;
  const cellH = 14;
  const gap = 3;
  const step = cellH + gap;

  items.forEach(([label, val], i) => {
    const x = 44 + i * 114;
    const barH = 38 + (Math.log1p(val) / Math.log1p(max)) * 150;
    const rows = Math.max(2, Math.round(barH / step));
    const topY = baseline - rows * step;

    g += `<g class="drop" style="animation-delay:${fmt(i * 0.22)}s">`;
    for (let j = 0; j < rows; j++) {
      // Darkest base at bottom, bright lavender at top
      const ratio = rows === 1 ? 1 : 1 - j / (rows - 1);
      const level = Math.min(4, Math.max(1, Math.floor(ratio * 4) + 1));
      g += `<rect x="${x}" y="${fmt(topY + j * step)}" width="${barW}" height="${cellH}" rx="3.5" fill="${t.squares[level]}"/>`;
    }
    g += `<text x="${x + barW / 2}" y="${fmt(topY - 12)}" text-anchor="middle" font-size="19" font-weight="700">${val}</text>`;
    g += `</g>`;
    // Fixed contrast: labels sit cleanly below bars on card background
    g += `<text x="${x + barW / 2}" y="318" text-anchor="middle" class="micro muted" style="font-weight:600">${label}</text>`;
  });

  return base(HALF, 348, t, g, fontData, 'sc');
}

function largestRemainder100(items) {
  const total = items.reduce((s, x) => s + x.percent, 0) || 1;
  const scaled = items.map((x, idx) => {
    const raw = (x.percent / total) * 100;
    return { idx, floor: Math.floor(raw), rem: raw - Math.floor(raw), pct: raw };
  });
  let sum = scaled.reduce((s, x) => s + x.floor, 0);
  scaled.sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < 100 - sum; i++) scaled[i % scaled.length].floor++;
  scaled.sort((a, b) => a.idx - b.idx);
  return scaled;
}

function languageCard(t, fontData) {
  let g = txt(36, 48, '04 / LANGUAGES · 100 CELLS', 'title') + sampleBadge(t, HALF);
  g += `<line x1="36" y1="64" x2="${HALF - 36}" y2="64" stroke="${t.divider}" stroke-width="1"/>`;

  const alloc = largestRemainder100(languages);
  const themedColors = t.name === 'dark'
    ? ['#B79CED', '#8B6CE8', '#CBD5E1', '#94A3B8', '#5A4D88']
    : ['#7C5CD6', '#A998E0', '#64748B', '#94A3B8', '#4E3996'];

  const cells = [];
  const enriched = languages.map((lang, i) => {
    const color = sample ? (themedColors[i] ?? t.squares[3]) : (langColorMap[lang.name] ?? lang.color ?? themedColors[i % themedColors.length]);
    for (let k = 0; k < alloc[i].floor; k++) cells.push(color);
    return { ...lang, color, pct: alloc[i].pct };
  });

  // 10×10 waffle grid
  for (let i = 0; i < 100; i++) {
    const x = 42 + (i % 10) * 26;
    const y = 84 + Math.floor(i / 10) * 24;
    g += sq(x, y, 20, cells[i] ?? t.squares[0], 4, 'pop', i * 0.018);
  }

  // Right-side legend list with clean alignment & mini bars
  enriched.forEach((l, i) => {
    const x = 336;
    const y = 104 + i * 48;
    g += `<rect x="${x}" y="${y - 10}" width="12" height="12" rx="3" fill="${l.color}"/>`;
    g += txt(x + 22, y, l.name, 'small', 'style="font-weight:600"');
    g += txt(HALF - 40, y, `${l.pct.toFixed(1)}%`, 'tiny muted', 'text-anchor="end"');
    // Mini proportion track
    const trackW = HALF - 40 - (x + 22);
    g += `<rect x="${x + 22}" y="${y + 10}" width="${fmt(trackW)}" height="4" rx="2" fill="${t.squares[0]}"/>`;
    g += `<rect x="${x + 22}" y="${y + 10}" width="${fmt(Math.max(4, (trackW * l.pct) / 100))}" height="4" rx="2" fill="${l.color}"/>`;
  });

  return base(HALF, 348, t, g, fontData, 'lc');
}

function streakCard(t, fontData) {
  let g = txt(38, 52, '05 / STREAK · CONTRIBUTION YEAR', 'title') + sampleBadge(t, W);
  g += `<line x1="38" y1="68" x2="${W - 38}" y2="68" stroke="${t.divider}" stroke-width="1"/>`;

  const days = contributions.slice(-371);
  const longStart = streak.longestStart ? days.findIndex(d => d.date === streak.longestStart) : -1;
  const longEnd = streak.longestEnd ? days.findIndex(d => d.date === streak.longestEnd) : -1;
  const gridX = 46;
  const gridY = 104;
  const cell = 15;
  const size = 11.5;

  // Month label placeholder row for crisp framing
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let lastMonth = -1;
  let lastLabelCol = -10;
  days.forEach((d, i) => {
    const col = Math.floor(i / 7);
    const row = i % 7;
    if (row === 0 && d.date) {
      const m = Number(d.date.slice(5, 7)) - 1;
      if (!Number.isNaN(m) && m !== lastMonth && col < 51 && col - lastLabelCol >= 3) {
        g += txt(gridX + col * cell, gridY - 12, monthNames[m], 'micro muted');
        lastMonth = m;
        lastLabelCol = col;
      }
    }
    const count = d.contributionCount || 0;
    const intensity = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 7 ? 3 : 4;
    const inLongest = longStart >= 0 && longEnd >= longStart && i >= longStart && i <= longEnd;
    const fill = inLongest ? t.accent : t.squares[intensity];
    g += sq(gridX + col * cell, gridY + row * cell, size, fill, 2.5, inLongest ? 'pop' : '', inLongest ? 2.5 + (i - longStart) * 0.1 : 0);
  });

  // Compact heatmap legend below grid
  const legY = gridY + 7 * cell + 28;
  g += txt(gridX, legY + 10, 'LESS', 'micro muted');
  for (let l = 0; l < 5; l++) {
    g += sq(gridX + 42 + l * 17, legY, 12, t.squares[l], 2.5);
  }
  g += txt(gridX + 136, legY + 10, 'MORE', 'micro muted');

  // Subtle vertical divider
  const divX = 876;
  g += `<line x1="${divX}" y1="90" x2="${divX}" y2="300" stroke="${t.divider}" stroke-width="1"/>`;

  // Right KPI column
  const kx = divX + 40;
  g += txt(kx, 118, String(streak.total), 'kpi accent') + txt(kx, 140, 'TOTAL CONTRIBUTIONS', 'micro muted');
  g += txt(kx, 198, String(streak.current), 'kpi') + txt(kx, 220, 'CURRENT STREAK (DAYS)', 'micro muted');
  g += txt(kx, 276, String(streak.longest), 'kpi') + txt(kx, 298, 'LONGEST STREAK (DAYS)', 'micro muted');
  g += txt(kx, 322, `${streak.longestStart ?? '—'} → ${streak.longestEnd ?? '—'}`, 'tiny muted');

  return base(W, 356, t, g, fontData, 'strc');
}

function projectsHeadingCard(t, fontData) {
  let g = txt(38, 56, '06 / SELECTED WORK · REPOSITORIES', 'title');
  // Fixed right alignment: text-anchor="end" prevents clipping off right edge!
  g += txt(W - 38, 56, `${projects.length} BUILDS  •  CLICK TO EXPLORE`, 'micro muted', 'text-anchor="end"');
  return base(W, 92, t, g, fontData, 'phc');
}

function wrapText(str, maxChars, maxLines = 2) {
  const words = String(str ?? '').split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars) {
      if (line) lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function projectCard(t, p, idx, fontData) {
  let g = `<rect x="28" y="28" width="8" height="24" rx="3" fill="${t.accent}"/>`;
  g += txt(48, 46, p.name, 'title');
  g += txt(HALF - 30, 46, `0${idx + 1} ↗`, 'micro muted', 'text-anchor="end"');

  wrapText(p.description, 60, 2).forEach((ln, j) => {
    g += txt(28, 82 + j * 21, ln, 'small muted');
  });

  // Language indicator
  const dotColor = langColorMap[p.language] ?? t.accent;
  g += `<circle cx="34" cy="142" r="5.5" fill="${dotColor}"/>`;
  g += txt(48, 146, p.language, 'tiny', 'style="font-weight:600"');

  // Tag pills sized dynamically to text
  let tx = 28;
  for (const tag of (p.tags ?? []).slice(0, 4)) {
    const pw = tag.length * 7.2 + 24;
    if (tx + pw > HALF - 26) break;
    g += `<rect x="${fmt(tx)}" y="166" width="${fmt(pw)}" height="28" rx="7" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>`;
    g += `<text x="${fmt(tx + pw / 2)}" y="184" text-anchor="middle" class="tiny" style="fill:${t.chipText};font-weight:600">${esc(tag)}</text>`;
    tx += pw + 8;
  }

  return base(HALF, 222, t, g, fontData, `pc${idx}`);
}

function renderLinkIcon(icon, cx, cy, fill) {
  const keyMap = {
    github: ['siGithub'],
    linkedin: ['siLinkedin'],
    discord: ['siDiscord'],
    vercel: ['siVercel'],
    instagram: ['siInstagram'],
    mail: ['siGmail']
  };
  const path = findSimpleIcon(keyMap[icon] ?? []);
  if (path) {
    return `<path d="${path}" transform="translate(${cx - 10} ${cy - 10}) scale(0.833)" fill="${fill}"/>`;
  }
  if (icon === 'linkedin') {
    return `<rect x="${cx - 10}" y="${cy - 10}" width="20" height="20" rx="4" fill="none" stroke="${fill}" stroke-width="2"/><text x="${cx}" y="${cy + 4.5}" text-anchor="middle" font-size="12" font-weight="700" fill="${fill}">in</text>`;
  }
  if (icon === 'mail') {
    return `<rect x="${cx - 10}" y="${cy - 8}" width="20" height="16" rx="3" fill="none" stroke="${fill}" stroke-width="2"/><path d="M${cx - 9} ${cy - 6}l9 7 9-7" fill="none" stroke="${fill}" stroke-width="2" stroke-linejoin="round"/>`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="9" fill="none" stroke="${fill}" stroke-width="2"/><path d="M${cx - 9} ${cy}h18M${cx} ${cy - 9}a13 13 0 0 1 0 18M${cx} ${cy - 9}a13 13 0 0 0 0 18" fill="none" stroke="${fill}" stroke-width="1.5"/>`;
}

function linkCard(t, l, idx, fontData) {
  const CW = 244;
  const CH = 84;
  let g = `<rect x="16" y="18" width="48" height="48" rx="12" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>`;
  g += renderLinkIcon(l.icon, 40, 42, t.accent);
  g += txt(78, 38, l.label, 'small', 'style="font-weight:700"');
  g += txt(78, 56, l.sublabel ?? '', 'tiny muted');
  if (l.url) {
    g += txt(CW - 18, 46, '↗', 'tiny muted', 'text-anchor="end"');
  }
  return base(CW, CH, t, g, fontData, `lnk${idx}`);
}

function footerCard(t, fontData) {
  let g = txt(38, 52, config.footer?.left ?? '$ git push origin main', 'small', 'style="font-weight:600"');
  g += txt(W - 38, 52, config.footer?.right ?? 'Everything up-to-date', 'small muted', 'text-anchor="end"');
  for (let i = 0; i < 44; i++) {
    g += sq(40 + i * 27.4, 78, 20, t.squares[1 + (i % 4)], 4, 'pop', i * 0.045);
  }
  return base(W, 124, t, g, fontData, 'fc');
}

function makeSampleDays() {
  const days = [];
  const start = new Date();
  start.setDate(start.getDate() - 370);
  for (let i = 0; i < 371; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const active = ((i * 7 + (i % 5)) % 11) >= 3;
    days.push({
      date: d.toISOString().slice(0, 10),
      contributionCount: active ? ((i * 3 + 2) % 9) + 1 : 0
    });
  }
  return days;
}

function charsForCard(key) {
  const common = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;!?-—_/>()•·↗&@#';
  if (key === 'header') {
    return `${config.displayName}${config.fullName}${config.degree}${(config.roleLines ?? []).join('')}${config.status}${(config.focusChips ?? []).join('')}${config.githubUsername}LAVENDER & SILVER EDITION SQUARES` + common;
  }
  if (key === 'about') {
    return `${config.about.map(x => x.message + x.meta).join('')}${config.fullName}ABOUT GIT LOG HEAD main branch` + common;
  }
  if (key === 'stack') return `${config.stack.join('')}STACK TOOLBOX TECHNOLOGIES` + common;
  if (key === 'stats') return `${JSON.stringify(stats)}GITHUB ACTIVITY COMMITS PULLS ISSUES STARS REPOS SAMPLE DATA` + common;
  if (key === 'languages') return `${languages.map(x => x.name + x.percent).join('')}LANGUAGES CELLS SAMPLE DATA` + common;
  if (key === 'streak') return `${JSON.stringify(streak)}STREAK CONTRIBUTION YEAR LESS MORE SAMPLE DATA JanFebMarAprMayJunJulAugSepOctNovDec` + common;
  if (key === 'projectsHeading') return 'SELECTED WORK REPOSITORIES BUILDS CLICK TO EXPLORE' + common;
  if (key.startsWith('project')) {
    const p = projects[Number(key.replace('project', '')) - 1];
    return `${p?.name ?? ''}${p?.description ?? ''}${p?.language ?? ''}${(p?.tags ?? []).join('')}` + common;
  }
  if (key.startsWith('link')) {
    const l = links.find(x => x.key === key);
    return `${l?.label ?? ''}${l?.sublabel ?? ''}` + common;
  }
  return `${config.footer?.left ?? ''}${config.footer?.right ?? ''}©` + common;
}

// Build card registry dynamically from config.json
const registry = [
  ['header', headerCard],
  ['about', aboutCard],
  ['stack', stackCard],
  ['stats', statsCard],
  ['languages', languageCard],
  ['streak', streakCard],
  ['projectsHeading', projectsHeadingCard],
  ...projects.map((p, i) => [`project${i + 1}`, (t, fd) => projectCard(t, p, i, fd)]),
  ...links.map((l, i) => [l.key, (t, fd) => linkCard(t, l, i, fd)]),
  ['footer', footerCard]
];

await mkdir(join(here, 'cards'), { recursive: true });
for (const [key, fn] of registry) {
  const fontData = await getFontData(charsForCard(key));
  const [light, dark] = await Promise.all([fn(themes.light, fontData), fn(themes.dark, fontData)]);
  await Promise.all([
    writeFile(join(here, 'cards', `${key}-light.svg`), light),
    writeFile(join(here, 'cards', `${key}-dark.svg`), dark)
  ]);
}

// Generate README.md dynamically
const picture = (key, alt, width = '100%') =>
  `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${key}-dark.svg">\n  <img src="profile/cards/${key}-light.svg" alt="${esc(alt)}" width="${width}" />\n</picture>`;

const projectRows = [];
for (let i = 0; i < projects.length; i += 2) {
  const cells = projects.slice(i, i + 2).map((p, offset) => {
    const key = `project${i + offset + 1}`;
    const img = picture(key, `${p.name}: ${p.description}`);
    return `<td width="49%">${p.url ? `<a href="${esc(p.url)}">${img}</a>` : img}</td>`;
  });
  projectRows.push(`<tr>${cells.join('')}</tr>`);
}

const linkWidth = `${Math.floor(96 / Math.max(1, links.length))}%`;
const linkCells = links.map(l => {
  const img = picture(l.key, `${l.label}${l.sublabel ? ` (${l.sublabel})` : ''}`);
  return `<td width="${linkWidth}">${l.url ? `<a href="${esc(l.url)}">${img}</a>` : img}</td>`;
});

const readmeLines = [
  `<!-- Generated by profile/render.mjs. Edit profile/config.json, then run npm run render. -->`,
  `# ${config.displayName} — ${config.fullName}`,
  picture('header', `${config.displayName} (${config.fullName}) — ${config.degree}`),
  ``,
  picture('about', 'About Ashish Sunil (Haruki) presented as a git log graph'),
  ``,
  picture('stack', 'Technology stack toolbox'),
  ``,
  `<table><tr><td width="49%">${picture('stats', 'GitHub activity statistics')}</td><td width="49%">${picture('languages', 'Programming language distribution')}</td></tr></table>`,
  ``,
  picture('streak', 'Contribution calendar and streak statistics'),
  ``,
  picture('projectsHeading', 'Selected projects heading'),
  ``,
  `<table>${projectRows.join('')}</table>`,
  ``,
  `<table><tr>${linkCells.join('')}</tr></table>`,
  ``,
  picture('footer', 'Git push complete — everything up-to-date'),
  ``
];
await writeFile(join(root, 'README.md'), readmeLines.join('\n'));

// Auto-generate preview.html from config.json so it never drifts or typos!
const pCard = (key, alt, cls = '') =>
  `<img data-card="${key}" class="${cls}" src="profile/cards/${key}-dark.svg" alt="${esc(alt)}">`;

const previewProjects = projects
  .map((p, i) => {
    const img = pCard(`project${i + 1}`, p.name);
    return p.url ? `<a class="project" href="${esc(p.url)}">${img}</a>` : `<div class="project">${img}</div>`;
  })
  .join('');

const previewLinks = links
  .map(l => {
    const img = pCard(l.key, l.label);
    return l.url ? `<a href="${esc(l.url)}">${img}</a>` : `<div>${img}</div>`;
  })
  .join('');

const previewHtml = `<!doctype html>
<html lang="en" class="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(config.displayName)} (${esc(config.fullName)}) — GitHub Profile Preview</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;background:#EAE9F0;color:#1B1B24;font:14px system-ui,-apple-system,sans-serif;transition:background .2s,color .2s}
    .bar{position:sticky;top:0;z-index:10;background:#F7F7FA;padding:12px 20px;border-bottom:1px solid #D6D4E3;display:flex;justify-content:space-between;align-items:center}
    .bar button{padding:7px 14px;border:1px solid #D4CCF0;background:#ECE9F8;color:#4D369E;border-radius:8px;cursor:pointer;font-weight:600}
    .bar button.active{background:#7C5CD6;color:#fff;border-color:#7C5CD6}
    .wrap{max-width:1280px;margin:24px auto;padding:0 16px}
    .sheet{background:#FFFFFF;border:1px solid #D6D4E3;border-radius:14px;padding:24px;display:flex;flex-direction:column;gap:14px}
    .sheet img{display:block;width:100%;height:auto}
    .pair,.projects,.links{display:flex;justify-content:space-between;gap:2%;width:100%}
    .pair img,.projects .project{width:49%}
    .projects{flex-wrap:wrap;row-gap:14px}
    .links{gap:1.5%}
    .links > *{flex:1;min-width:0}
    .dark body{background:#09090D;color:#F1F2F6}
    .dark .bar{background:#111116;color:#F1F2F6;border-color:#2E2D3D}
    .dark .bar button{background:#1E1B2E;color:#D2C4FA;border-color:#352F52}
    .dark .bar button.active{background:#8B6CE8;color:#fff;border-color:#8B6CE8}
    .dark .sheet{background:#0D0D12;border-color:#2E2D3D}
    @media(max-width:760px){
      .sheet{padding:12px}
      .pair,.projects,.links{flex-wrap:wrap}
      .pair img,.projects .project{width:100%}
      .links > *{flex:1 1 45%}
    }
  </style>
</head>
<body>
  <header class="bar">
    <strong>${esc(config.displayName)} / @${esc(config.githubUsername)} · Lavender &amp; Silver Preview</strong>
    <div>
      <button data-theme="light">Light</button>
      <button data-theme="dark" class="active">Dark</button>
    </div>
  </header>
  <div class="wrap">
    <main class="sheet">
      ${pCard('header', `${config.displayName} header`)}
      ${pCard('about', 'About git log')}
      ${pCard('stack', 'Technology stack')}
      <div class="pair">
        ${pCard('stats', 'GitHub statistics')}
        ${pCard('languages', 'Language distribution')}
      </div>
      ${pCard('streak', 'Contribution calendar and streak')}
      ${pCard('projectsHeading', 'Selected projects heading')}
      <div class="projects">${previewProjects}</div>
      <div class="links">${previewLinks}</div>
      ${pCard('footer', 'Git push origin main footer')}
    </main>
  </div>
  <script>
    const buttons = document.querySelectorAll('[data-theme]');
    buttons.forEach(btn => btn.addEventListener('click', () => {
      const t = btn.dataset.theme;
      document.documentElement.classList.toggle('dark', t === 'dark');
      buttons.forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('img[data-card]').forEach(img => {
        img.src = 'profile/cards/' + img.dataset.card + '-' + t + '.svg';
      });
    }));
  </script>
</body>
</html>
`;
await writeFile(join(root, 'preview.html'), previewHtml);

const totalCards = registry.length * 2;
console.log(`Rendered ${totalCards} SVG cards (light + dark), README.md, and preview.html${sample ? ' using clearly labelled sample data.' : ' using live GitHub data.'}`);
