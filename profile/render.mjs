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
const spotlight = config.spotlight ?? null;
const links = config.links ?? [];

// Haruki Signature Theme — Lavender & Silver (Balanced cyber-editorial)
const themes = {
  light: {
    name: 'light',
    bg: '#F7F7FB',
    surface: '#EFEFF6',
    panel: '#ECEBF4',
    border: '#D5D2E4',
    reticle: '#9E8FD8',
    dotGrid: '#D8D4E8',
    text: '#191822',
    muted: '#616375',
    accent: '#7151CE',
    accentSoft: '#A593DE',
    accentRing: '#B2A3E6',
    glowOpacity: '0.18',
    squares: ['#E7E5F0', '#CFC7EA', '#A593DE', '#7151CE', '#4F33A8'],
    statusDot: '#16A34A',
    statusBg: '#EAF7EF',
    statusBorder: '#BBE5CA',
    statusText: '#166534',
    chipBg: '#ECE8F8',
    chipBorder: '#D2C9EF',
    chipText: '#493196',
    divider: '#DDDCE9',
    duotoneLow: [24, 21, 38],
    duotoneMid: [130, 128, 152],
    duotoneHigh: [232, 230, 244]
  },
  dark: {
    name: 'dark',
    bg: '#0E0E14',
    surface: '#15141E',
    panel: '#171622',
    border: '#2B2A3B',
    reticle: '#7C65CC',
    dotGrid: '#242235',
    text: '#F1F2F7',
    muted: '#9CA3B5',
    accent: '#B99FF0',
    accentSoft: '#8A6BE8',
    accentRing: '#765DC9',
    glowOpacity: '0.36',
    squares: ['#1C1B27', '#322C4C', '#594C89', '#8A6BE8', '#C9BBFD'],
    statusDot: '#22C55E',
    statusBg: '#11241A',
    statusBorder: '#1E462E',
    statusText: '#86EFAC',
    chipBg: '#1C192D',
    chipBorder: '#352F54',
    chipText: '#D5C8FB',
    divider: '#252334',
    duotoneLow: [22, 19, 34],
    duotoneMid: [132, 130, 156],
    duotoneHigh: [236, 234, 250]
  }
};

const langColorMap = {
  Python: '#9B87F5',
  TypeScript: '#7C93E8',
  JavaScript: '#CBD5E1',
  HTML: '#A5B4FC',
  CSS: '#8A6BE8',
  Shell: '#94A3B8',
  Kotlin: '#B99FF0',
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
*{box-sizing:border-box}text{font-family:${fontData ? 'JetBrains,' : ''}'JetBrains Mono','SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;fill:${t.text}}.muted{fill:${t.muted}}.sample{font-size:10px;letter-spacing:1.1px;fill:${t.chipText};font-weight:600}.title{font-size:16.5px;font-weight:700;letter-spacing:1.25px}.lead{font-size:15.5px;font-weight:600}.small{font-size:13px}.tiny{font-size:11px;letter-spacing:.25px}.micro{font-size:10px;letter-spacing:.85px}.kpi{font-size:29px;font-weight:700}.accent{fill:${t.accent}}
@keyframes pop{0%,6%{opacity:.18;transform:scale(.48)}14%,84%{opacity:1;transform:scale(1)}93%,100%{opacity:.18;transform:scale(.48)}}
@keyframes pulse{0%,100%{opacity:.95}50%{opacity:.38}}
@keyframes blink{0%,48%{opacity:1}50%,100%{opacity:.08}}
@keyframes orbit{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes sweep{0%,14%{transform:translateX(-240px);opacity:0}26%,72%{opacity:.46}84%,100%{transform:translateX(840px);opacity:0}}
@keyframes flip{0%,8%{opacity:0;transform:scale(.93)}18%,84%{opacity:1;transform:scale(1)}93%,100%{opacity:0;transform:scale(.93)}}
@keyframes drop{0%,8%{opacity:0;transform:translateY(-16px)}20%,84%{opacity:1;transform:translateY(0)}93%,100%{opacity:0;transform:translateY(12px)}}
@keyframes wave{0%,100%{transform:scaleY(.35);opacity:.48}50%{transform:scaleY(1);opacity:1}}
.pop{transform-box:fill-box;transform-origin:center;animation:pop 12s infinite both}
.softpop{animation:pulse 4.5s ease-in-out infinite}
.blink{animation:blink 1.15s steps(1,end) infinite}
.orbit{animation:orbit 24s linear infinite}
.flip{transform-box:fill-box;transform-origin:center;animation:flip 12s infinite both}
.drop{animation:drop 12s infinite both}
.sweep{animation:sweep 12s infinite linear;pointer-events:none}
.wave{transform-box:fill-box;transform-origin:center;animation:wave 2.6s ease-in-out infinite}
@media(prefers-reduced-motion:reduce){.pop,.softpop,.blink,.orbit,.flip,.drop,.sweep,.wave{animation:none!important;opacity:1!important;transform:none!important}}</style>`;

// Corner reticle ticks for signature cyber-editorial framing
function reticles(w, h, color, pad = 12, len = 10) {
  return `<g fill="none" stroke="${color}" stroke-width="1.35" stroke-linecap="round" opacity="0.65">` +
    `<path d="M${pad} ${pad + len}V${pad}H${pad + len}"/>` +
    `<path d="M${w - pad - len} ${pad}H${w - pad}V${pad + len}"/>` +
    `<path d="M${pad} ${h - pad - len}V${h - pad}H${pad + len}"/>` +
    `<path d="M${w - pad - len} ${h - pad}H${w - pad}V${h - pad - len}"/>` +
    `</g>`;
}

// Signature card wrapper: dot-grid backdrop + top-edge lavender hairline + corner reticles
const base = (w, h, t, content, fontData = '', id = 'card', opts = {}) => {
  const showReticles = opts.reticles !== false;
  const rx = opts.rx ?? 14;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<defs>${css(t, fontData)}` +
    `<clipPath id="${id}"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${rx}"/></clipPath>` +
    `<pattern id="${id}dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="0.9" fill="${t.dotGrid}" opacity="0.65"/></pattern>` +
    `<linearGradient id="${id}top" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${t.accent}" stop-opacity="0"/><stop offset="0.2" stop-color="${t.accent}" stop-opacity="0.78"/><stop offset="0.55" stop-color="${t.accentSoft}" stop-opacity="0.35"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></linearGradient>` +
    `</defs>` +
    `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${rx}" fill="${t.bg}" stroke="${t.border}" stroke-width="1.5"/>` +
    `<g clip-path="url(#${id})">` +
    `<rect x="0" y="0" width="${w}" height="${h}" fill="url(#${id}dots)"/>` +
    `<rect x="0" y="1" width="${w}" height="2" fill="url(#${id}top)"/>` +
    content +
    (showReticles ? reticles(w, h, t.reticle, opts.retPad ?? 11, opts.retLen ?? 9) : '') +
    `</g></svg>`;
};

const sq = (x, y, s, fill, rx = 2.5, cls = '', delay = 0) =>
  `<rect${cls ? ` class="${cls}"` : ''}${cls && delay ? ` style="animation-delay:${fmt(delay)}s"` : ''} x="${fmt(x)}" y="${fmt(y)}" width="${fmt(s)}" height="${fmt(s)}" rx="${rx}" fill="${fill}"/>`;

const txt = (x, y, s, cls = '', extra = '') =>
  `<text x="${fmt(x)}" y="${fmt(y)}"${cls ? ` class="${cls}"` : ''}${extra ? ` ${extra}` : ''}>${esc(s)}</text>`;

const eyebrow = (x, y, num, label, t) =>
  `<text x="${fmt(x)}" y="${fmt(y)}" class="title"><tspan fill="${t.accent}">${esc(num)}</tspan><tspan fill="${t.muted}" dx="7">//</tspan><tspan fill="${t.text}" dx="7">${esc(label)}</tspan></text>`;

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

// Complete 5×7 dot-matrix glyph map for A-Z, 0-9 & punctuation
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
        const lum = data[i] / 255;
        out.push({ x, y, lum });
      }
    }
    return out;
  } catch {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if ((x + 0.5 - N / 2) ** 2 + (y + 0.5 - N / 2) ** 2 > (N / 2) ** 2) continue;
        out.push({ x, y, lum: 0.35 + (((x * 7 + y * 13) % 90) / 160) });
      }
    }
    return out;
  }
}

const avatar = await avatarSquares();
const lerp = (a, b, p) => Math.round(a + (b - a) * p);
const duotoneHex = (lum, t) => {
  const c = Math.max(0, Math.min(1, lum));
  const [a, b, p] = c < 0.5
    ? [t.duotoneLow, t.duotoneMid, c * 2]
    : [t.duotoneMid, t.duotoneHigh, (c - 0.5) * 2];
  return '#' + [lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p)]
    .map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0'))
    .join('');
};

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
  return `<text x="${fmt(cx)}" y="${fmt(cy + 5)}" text-anchor="middle" font-size="14" font-weight="700" fill="${fill}">&gt;_</text>`;
}

function headerCard(t, fontData) {
  let g = '';
  const AN = config.avatar?.grid ?? 46;
  const SIZE = 308;
  const AX = 60;
  const AY = 52;
  const CX = AX + SIZE / 2;
  const CY = AY + SIZE / 2;
  const CELL = SIZE / AN;

  // Ambient soft lavender halo behind avatar & banner (subtle in light, rich in dark)
  g += `<defs>` +
    `<radialGradient id="avGlow"><stop offset="0" stop-color="${t.accent}" stop-opacity="${t.glowOpacity}"/><stop offset="1" stop-color="${t.bg}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="shine"><stop offset="0" stop-color="${t.bg}" stop-opacity="0"/><stop offset=".5" stop-color="${t.accent}" stop-opacity=".44"/><stop offset="1" stop-color="${t.bg}" stop-opacity="0"/></linearGradient>` +
    `</defs>`;
  g += `<circle cx="${fmt(CX)}" cy="${fmt(CY)}" r="196" fill="url(#avGlow)"/>`;

  // Architectural top eyebrow tag
  g += `<text x="${W - 40}" y="38" text-anchor="end" class="micro muted">SYS // ${esc(config.githubUsername.toUpperCase())}</text>`;

  // Orbital avatar frame: inner border + dashed outer ring + cardinal ticks + rotating accent nodes
  g += `<circle cx="${fmt(CX)}" cy="${fmt(CY)}" r="${fmt(SIZE / 2 + 2)}" fill="none" stroke="${t.border}" stroke-width="1"/>`;
  g += `<circle cx="${fmt(CX)}" cy="${fmt(CY)}" r="${fmt(SIZE / 2 + 10)}" fill="none" stroke="${t.accentRing}" stroke-width="1.35" stroke-dasharray="3 7" opacity="0.8"/>`;
  const rTick = SIZE / 2 + 16;
  g += `<g stroke="${t.accent}" stroke-width="1.6" stroke-linecap="round" opacity="0.85">` +
    `<line x1="${fmt(CX)}" y1="${fmt(CY - rTick)}" x2="${fmt(CX)}" y2="${fmt(CY - rTick - 6)}"/>` +
    `<line x1="${fmt(CX)}" y1="${fmt(CY + rTick)}" x2="${fmt(CX)}" y2="${fmt(CY + rTick + 6)}"/>` +
    `<line x1="${fmt(CX - rTick)}" y1="${fmt(CY)}" x2="${fmt(CX - rTick - 6)}" y2="${fmt(CY)}"/>` +
    `<line x1="${fmt(CX + rTick)}" y1="${fmt(CY)}" x2="${fmt(CX + rTick + 6)}" y2="${fmt(CY)}"/>` +
    `</g>`;
  g += `<g class="orbit" style="transform-origin:${fmt(CX)}px ${fmt(CY)}px">` +
    `<circle cx="${fmt(CX)}" cy="${fmt(CY - SIZE / 2 - 10)}" r="3.8" fill="${t.accent}"/>` +
    `<circle cx="${fmt(CX)}" cy="${fmt(CY + SIZE / 2 + 10)}" r="2.6" fill="${t.muted}"/>` +
    `</g>`;

  // Circular silver-lavender duotone square-mosaic avatar from Haruki.jpg
  avatar.forEach(p => {
    const hex = duotoneHex(p.lum, t);
    const delay = (p.x * 0.012 + p.y * 0.018) % 0.9;
    g += sq(AX + p.x * CELL, AY + p.y * CELL, CELL * 0.88, hex, 1.4, delay > 0.74 ? 'softpop' : '', delay);
  });

  // Bold 5×7 dot-matrix "HARUKI" banner with ambient glow + blinking terminal cursor
  const name = (config.displayName ?? config.githubUsername).toUpperCase();
  const cell = name.length <= 7 ? 16 : name.length <= 10 ? 12 : 10;
  const step = cell * 6.1;
  const startX = 434;
  const startY = 82;
  const bannerWidth = Math.max(0, name.length * step - cell * 1.1);

  g += `<defs><filter id="hGlow" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="10" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter><clipPath id="bannerClip"><rect x="${startX - 6}" y="${startY - 6}" width="${fmt(bannerWidth + 24)}" height="${cell * 7 + 12}" rx="6"/></clipPath></defs>`;

  // Soft glow under active letters
  g += `<rect x="${startX}" y="${startY + 18}" width="${fmt(bannerWidth)}" height="${cell * 5}" rx="20" fill="${t.accent}" opacity="${t.name === 'dark' ? '0.09' : '0.04'}" filter="url(#hGlow)"/>`;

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

  // Blinking lavender cursor block right beside HARUKI
  g += `<rect class="blink" x="${fmt(gx + 6)}" y="${startY + 4}" width="12" height="${fmt(cell * 7 - 12)}" rx="3" fill="${t.accent}" opacity="0.85"/>`;
  g += `<rect class="sweep" x="${startX - 40}" y="${startY - 12}" width="170" height="${cell * 7 + 24}" fill="url(#shine)" clip-path="url(#bannerClip)"/>`;

  // Identity & role lines
  g += txt(434, 240, `${config.fullName}  ·  ${config.degree}`, 'lead');
  (config.roleLines ?? []).slice(0, 2).forEach((line, i) => {
    g += txt(434, 274 + i * 22, line, 'small muted');
  });

  // Status pill + focus chips
  let chipX = 434;
  const chipY = 322;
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

  // Haruki-native terminal caption row (replaces generic "SQUARES")
  g += `<line x1="40" y1="378" x2="${W - 40}" y2="378" stroke="${t.divider}" stroke-width="1" opacity="0.7"/>`;
  g += `<text x="44" y="401" class="micro"><tspan fill="${t.accent}">haruki@github:~$</tspan><tspan fill="${t.muted}" dx="10">whoami  →  ashish_sunil</tspan></text>`;
  g += txt(W - 44, 401, 'APPSEC · AI · WEB  •  B.TECH CSE', 'micro muted', 'text-anchor="end"');

  return base(W, 424, t, g, fontData, 'hc');
}

// Redesigned 01 // PROFILE — sleek profile.yml terminal dossier + 2×2 focus pillars
function aboutCard(t, fontData) {
  let g = eyebrow(38, 50, '01', 'PROFILE & FOCUS', t);
  g += txt(W - 38, 50, 'cat profile.yml  •  4 PILLARS', 'micro muted', 'text-anchor="end"');
  g += `<line x1="38" y1="66" x2="${W - 38}" y2="66" stroke="${t.divider}" stroke-width="1"/>`;

  // Left: Terminal dossier panel (profile.yml)
  const px = 38;
  const py = 86;
  const pw = 548;
  const ph = 266;
  g += `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="12" fill="${t.surface}" stroke="${t.border}" stroke-width="1.2"/>`;
  g += `<line x1="${px}" y1="${py + 34}" x2="${px + pw}" y2="${py + 34}" stroke="${t.divider}" stroke-width="1"/>`;
  // Subtle monochrome/lavender window dots
  g += `<circle cx="${px + 18}" cy="${py + 17}" r="4" fill="${t.accent}" opacity="0.9"/>`;
  g += `<circle cx="${px + 33}" cy="${py + 17}" r="4" fill="${t.muted}" opacity="0.55"/>`;
  g += `<circle cx="${px + 48}" cy="${py + 17}" r="4" fill="${t.border}" opacity="0.95"/>`;
  g += txt(px + 68, py + 21, 'profile.yml', 'micro muted', 'style="font-weight:600"');
  g += txt(px + pw - 16, py + 21, 'YAML', 'micro accent', 'text-anchor="end"');

  (config.dossier ?? []).slice(0, 7).forEach((row, i) => {
    const ry = py + 62 + i * 29;
    g += `<text x="${px + 20}" y="${ry}" class="small" style="fill:${t.accent}">${esc(row.key)}</text>`;
    g += `<text x="${px + 92}" y="${ry}" class="small muted">:</text>`;
    if (row.accent) {
      g += `<rect x="${px + 108}" y="${ry - 14}" width="${fmt(row.value.length * 6.8 + 20)}" height="21" rx="5" fill="${t.statusBg}" stroke="${t.statusBorder}" stroke-width="1"/>`;
      g += `<text x="${px + 118}" y="${ry}" class="tiny" style="fill:${t.statusText};font-weight:700">${esc(row.value)}</text>`;
    } else {
      g += txt(px + 110, ry, row.value, 'small');
    }
  });

  // Right: 2×2 Focus Bento Tiles
  const gx0 = 606;
  const tileW = 308;
  const tileH = 124;
  const gap = 18;
  (config.pillars ?? []).slice(0, 4).forEach((p, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = gx0 + col * (tileW + gap);
    const y = py + row * (tileH + gap);
    const words = p.desc.split(/\s+/);
    const lines = [];
    let ln = '';
    for (const w of words) {
      if ((ln + ' ' + w).trim().length > 40) {
        lines.push(ln);
        ln = w;
      } else ln = (ln + ' ' + w).trim();
    }
    if (ln) lines.push(ln);

    g += `<g class="flip" style="animation-delay:${fmt(i * 0.25)}s">`;
    g += `<rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${t.surface}" stroke="${t.border}" stroke-width="1.2"/>`;
    g += `<rect x="${x + 18}" y="${y}" width="44" height="2.5" rx="1.25" fill="${t.accent}"/>`;
    g += `<rect x="${x + 18}" y="${y + 18}" width="32" height="22" rx="5" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>`;
    g += `<text x="${x + 34}" y="${y + 33}" text-anchor="middle" class="micro" style="fill:${t.chipText};font-weight:700">${esc(p.code)}</text>`;
    g += txt(x + 60, y + 34, p.title, 'small', 'style="font-weight:700"');
    lines.slice(0, 2).forEach((line, j) => {
      g += txt(x + 18, y + 68 + j * 20, line, 'tiny muted');
    });
    g += `</g>`;
  });

  return base(W, 384, t, g, fontData, 'ac');
}

function stackCard(t, fontData) {
  let g = eyebrow(38, 50, '02', 'STACK · TOOLBOX', t);
  g += txt(W - 38, 50, `${Math.min(16, config.stack.length)} TECHNOLOGIES`, 'micro muted', 'text-anchor="end"');
  g += `<line x1="38" y1="66" x2="${W - 38}" y2="66" stroke="${t.divider}" stroke-width="1"/>`;

  const cols = 8;
  const tileW = 142;
  const tileH = 104;
  const startX = 46;
  const startY = 88;
  const gapX = 10;
  const gapY = 18;

  config.stack.slice(0, 16).forEach((name, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const cx = x + tileW / 2;
    const cy = y + 44;

    g += `<g class="flip" style="animation-delay:${fmt(i * 0.14)}s">`;
    g += `<rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="11" fill="${t.surface}" stroke="${t.border}" stroke-width="1.2"/>`;
    g += `<rect x="${x + 12}" y="${y}" width="22" height="2" rx="1" fill="${t.accent}" opacity="0.65"/>`;
    g += txt(x + tileW - 10, y + 17, String(i + 1).padStart(2, '0'), 'micro muted', 'text-anchor="end" opacity="0.55"');
    g += `<rect x="${fmt(cx - 23)}" y="${fmt(cy - 23)}" width="46" height="46" rx="10" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>`;
    g += renderTechMark(name, cx, cy, 24, t.accent);
    g += `<text x="${fmt(cx)}" y="${y + 88}" text-anchor="middle" class="tiny" style="font-weight:600">${esc(name.slice(0, 13))}</text>`;
    g += `</g>`;
  });

  return base(W, 342, t, g, fontData, 'stc');
}

function statsCard(t, fontData) {
  let g = eyebrow(36, 48, '03', 'ACTIVITY', t) + sampleBadge(t, HALF);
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
      const ratio = rows === 1 ? 1 : 1 - j / (rows - 1);
      const level = Math.min(4, Math.max(1, Math.floor(ratio * 4) + 1));
      g += `<rect x="${x}" y="${fmt(topY + j * step)}" width="${barW}" height="${cellH}" rx="3.5" fill="${t.squares[level]}"/>`;
    }
    g += `<text x="${x + barW / 2}" y="${fmt(topY - 12)}" text-anchor="middle" font-size="19" font-weight="700">${val}</text>`;
    g += `</g>`;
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
  let g = eyebrow(36, 48, '04', 'LANGUAGES · 100 CELLS', t) + sampleBadge(t, HALF);
  g += `<line x1="36" y1="64" x2="${HALF - 36}" y2="64" stroke="${t.divider}" stroke-width="1"/>`;

  const alloc = largestRemainder100(languages);
  const themedColors = t.name === 'dark'
    ? ['#B99FF0', '#8A6BE8', '#CBD5E1', '#94A3B8', '#594C89']
    : ['#7151CE', '#A593DE', '#64748B', '#94A3B8', '#4F33A8'];

  const cells = [];
  const enriched = languages.map((lang, i) => {
    const color = sample ? (themedColors[i] ?? t.squares[3]) : (langColorMap[lang.name] ?? lang.color ?? themedColors[i % themedColors.length]);
    for (let k = 0; k < alloc[i].floor; k++) cells.push(color);
    return { ...lang, color, pct: alloc[i].pct };
  });

  for (let i = 0; i < 100; i++) {
    const x = 42 + (i % 10) * 26;
    const y = 84 + Math.floor(i / 10) * 24;
    g += sq(x, y, 20, cells[i] ?? t.squares[0], 4, 'pop', i * 0.018);
  }

  enriched.forEach((l, i) => {
    const x = 336;
    const y = 104 + i * 48;
    g += `<rect x="${x}" y="${y - 10}" width="12" height="12" rx="3" fill="${l.color}"/>`;
    g += txt(x + 22, y, l.name, 'small', 'style="font-weight:600"');
    g += txt(HALF - 40, y, `${l.pct.toFixed(1)}%`, 'tiny muted', 'text-anchor="end"');
    const trackW = HALF - 40 - (x + 22);
    g += `<rect x="${x + 22}" y="${y + 10}" width="${fmt(trackW)}" height="4" rx="2" fill="${t.squares[0]}"/>`;
    g += `<rect x="${x + 22}" y="${y + 10}" width="${fmt(Math.max(4, (trackW * l.pct) / 100))}" height="4" rx="2" fill="${l.color}"/>`;
  });

  return base(HALF, 348, t, g, fontData, 'lc');
}

function streakCard(t, fontData) {
  let g = eyebrow(38, 50, '05', 'STREAK · CONTRIBUTION YEAR', t) + sampleBadge(t, W);
  g += `<line x1="38" y1="66" x2="${W - 38}" y2="66" stroke="${t.divider}" stroke-width="1"/>`;

  const days = contributions.slice(-371);
  const longStart = streak.longestStart ? days.findIndex(d => d.date === streak.longestStart) : -1;
  const longEnd = streak.longestEnd ? days.findIndex(d => d.date === streak.longestEnd) : -1;
  const gridX = 46;
  const gridY = 104;
  const cell = 15;
  const size = 11.5;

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

  const legY = gridY + 7 * cell + 28;
  g += txt(gridX, legY + 10, 'LESS', 'micro muted');
  for (let l = 0; l < 5; l++) {
    g += sq(gridX + 42 + l * 17, legY, 12, t.squares[l], 2.5);
  }
  g += txt(gridX + 136, legY + 10, 'MORE', 'micro muted');

  const divX = 876;
  g += `<line x1="${divX}" y1="88" x2="${divX}" y2="306" stroke="${t.divider}" stroke-width="1"/>`;

  // Dark-mode subtle ambient glow behind top KPI figure
  if (t.name === 'dark') {
    g += `<defs><filter id="kGlow" x="-30%" y="-40%" width="160%" height="180%"><feGaussianBlur stdDeviation="8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  }

  const kx = divX + 42;
  g += `<text x="${kx}" y="118" class="kpi accent"${t.name === 'dark' ? ' filter="url(#kGlow)"' : ''}>${esc(String(streak.total))}</text>` + txt(kx, 140, 'TOTAL CONTRIBUTIONS', 'micro muted');
  g += txt(kx, 198, String(streak.current), 'kpi') + txt(kx, 220, 'CURRENT STREAK (DAYS)', 'micro muted');
  g += txt(kx, 276, String(streak.longest), 'kpi') + txt(kx, 298, 'LONGEST STREAK (DAYS)', 'micro muted');
  g += txt(kx, 322, `${streak.longestStart ?? '—'} → ${streak.longestEnd ?? '—'}`, 'tiny muted');

  return base(W, 356, t, g, fontData, 'strc');
}

function projectsHeadingCard(t, fontData) {
  const count = projects.length + (spotlight ? 1 : 0);
  let g = eyebrow(38, 54, '06', 'SELECTED WORK', t);
  g += txt(W - 38, 54, `${count} BUILDS  •  REPOSITORIES & BOTS`, 'micro muted', 'text-anchor="end"');
  return base(W, 88, t, g, fontData, 'phc', { retLen: 7 });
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
  let g = `<rect x="28" y="29" width="28" height="22" rx="5" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>`;
  g += `<text x="42" y="44" text-anchor="middle" class="micro" style="fill:${t.chipText};font-weight:700">0${idx + 1}</text>`;
  g += txt(66, 46, p.name, 'title');
  g += txt(HALF - 30, 46, '↗', 'small muted', 'text-anchor="end"');

  wrapText(p.description, 60, 2).forEach((ln, j) => {
    g += txt(28, 84 + j * 21, ln, 'small muted');
  });

  const dotColor = langColorMap[p.language] ?? t.accent;
  g += `<circle cx="34" cy="142" r="5.5" fill="${dotColor}"/>`;
  g += txt(48, 146, p.language, 'tiny', 'style="font-weight:600"');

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

// 5th full-width featured strip for Celeste / Celune Discord systems
function spotlightCard(t, s, fontData) {
  let g = `<rect x="38" y="32" width="52" height="52" rx="12" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>`;
  const discordPath = findSimpleIcon(['siDiscord']);
  if (discordPath) {
    g += `<path d="${discordPath}" transform="translate(50 44) scale(1.16)" fill="${t.accent}"/>`;
  }
  g += txt(110, 50, s.name, 'title');
  const badge = s.badge ?? 'FEATURED';
  const bw = badge.length * 6.8 + 24;
  g += `<rect x="312" y="33" width="${fmt(bw)}" height="22" rx="6" fill="${t.statusBg}" stroke="${t.statusBorder}" stroke-width="1"/>`;
  g += `<circle cx="324" cy="44" r="3.2" fill="${t.statusDot}" class="softpop"/>`;
  g += `<text x="334" y="48" class="micro" style="fill:${t.statusText};font-weight:700">${esc(badge)}</text>`;

  g += txt(110, 76, s.description, 'small muted');

  // Right-side language dot + tags
  const dotColor = langColorMap[s.language] ?? t.accent;
  let tx = W - 40;
  for (const tag of [...(s.tags ?? [])].reverse()) {
    const pw = tag.length * 7 + 22;
    tx -= pw;
    g += `<rect x="${fmt(tx)}" y="100" width="${fmt(pw)}" height="26" rx="7" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>`;
    g += `<text x="${fmt(tx + pw / 2)}" y="117" text-anchor="middle" class="tiny" style="fill:${t.chipText};font-weight:600">${esc(tag)}</text>`;
    tx -= 8;
  }
  g += `<circle cx="116" cy="113" r="5" fill="${dotColor}"/>`;
  g += txt(130, 117, s.language, 'tiny', 'style="font-weight:600"');

  return base(W, 148, t, g, fontData, 'spot');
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
  return `<circle cx="${cx}" cy="${cy}" r="9" fill="none" stroke="${fill}" stroke-width="2"/>`;
}

function linkCard(t, l, idx, fontData) {
  const CW = 244;
  const CH = 84;
  let g = `<rect x="16" y="18" width="48" height="48" rx="11" fill="${t.chipBg}" stroke="${t.chipBorder}" stroke-width="1"/>`;
  g += renderLinkIcon(l.icon, 40, 42, t.accent);
  g += txt(78, 38, l.label, 'small', 'style="font-weight:700"');
  g += txt(78, 56, l.sublabel ?? '', 'tiny muted');
  if (l.url) {
    g += txt(CW - 18, 46, '↗', 'tiny muted', 'text-anchor="end"');
  }
  return base(CW, CH, t, g, fontData, `lnk${idx}`, { retLen: 6, retPad: 8 });
}

// Upgraded terminal footer with blinking cursor + animated lavender signal equalizer
function footerCard(t, fontData) {
  const cmd = (config.footer?.left ?? '$ whoami → haruki').replace(/^\$\s*/, '').replace(/\s+/g, ' ');
  let g = `<text x="38" y="48" class="small" style="font-weight:600"><tspan fill="${t.accent}">$</tspan><tspan fill="${t.text}" dx="8">${esc(cmd)}</tspan></text>`;
  const cursorX = 38 + 18 + cmd.length * 7.75;
  g += `<rect class="blink" x="${fmt(cursorX)}" y="34" width="8" height="17" rx="2" fill="${t.accent}"/>`;
  g += txt(W - 38, 48, config.footer?.right ?? '© 2026 Ashish Sunil', 'small muted', 'text-anchor="end"');

  // Animated 48-bar lavender/silver equalizer strip
  const bars = 48;
  const totalW = W - 76;
  const gap = totalW / bars;
  for (let i = 0; i < bars; i++) {
    const h = 10 + Math.round(Math.abs(Math.sin(i * 0.42)) * 18);
    const y = 84 - h / 2;
    const fill = t.squares[1 + (i % 4)];
    g += `<rect class="wave" style="animation-delay:${fmt((i * 0.08) % 2.4)}s" x="${fmt(38 + i * gap)}" y="${fmt(y)}" width="${fmt(Math.max(8, gap - 10))}" height="${h}" rx="3.5" fill="${fill}"/>`;
  }

  return base(W, 122, t, g, fontData, 'fc', { retLen: 7 });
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
  const common = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;!?-—_/>()•·↗&@#~$';
  if (key === 'header') {
    return `${config.displayName}${config.fullName}${config.degree}${(config.roleLines ?? []).join('')}${config.status}${(config.focusChips ?? []).join('')}${config.githubUsername}haruki@github whoami ashish_sunil SYS APPSEC AI WEB` + common;
  }
  if (key === 'about') {
    return `${(config.dossier ?? []).map(x => x.key + x.value).join('')}${(config.pillars ?? []).map(x => x.code + x.title + x.desc).join('')}PROFILE FOCUS profile.yml YAML PILLARS cat` + common;
  }
  if (key === 'stack') return `${config.stack.join('')}STACK TOOLBOX TECHNOLOGIES` + common;
  if (key === 'stats') return `${JSON.stringify(stats)}ACTIVITY COMMITS PULLS ISSUES STARS REPOS SAMPLE DATA` + common;
  if (key === 'languages') return `${languages.map(x => x.name + x.percent).join('')}LANGUAGES CELLS SAMPLE DATA` + common;
  if (key === 'streak') return `${JSON.stringify(streak)}STREAK CONTRIBUTION YEAR LESS MORE SAMPLE DATA JanFebMarAprMayJunJulAugSepOctNovDec` + common;
  if (key === 'projectsHeading') return 'SELECTED WORK BUILDS REPOSITORIES BOTS' + common;
  if (key === 'spotlight') return `${spotlight?.name ?? ''}${spotlight?.badge ?? ''}${spotlight?.description ?? ''}${spotlight?.language ?? ''}${(spotlight?.tags ?? []).join('')}` + common;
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

const registry = [
  ['header', headerCard],
  ['about', aboutCard],
  ['stack', stackCard],
  ['stats', statsCard],
  ['languages', languageCard],
  ['streak', streakCard],
  ['projectsHeading', projectsHeadingCard],
  ...projects.map((p, i) => [`project${i + 1}`, (t, fd) => projectCard(t, p, i, fd)]),
  ...(spotlight ? [['spotlight', (t, fd) => spotlightCard(t, spotlight, fd)]] : []),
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

// Generate README.md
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
  picture('about', 'Profile dossier (profile.yml) and core focus pillars'),
  ``,
  picture('stack', 'Technology stack toolbox'),
  ``,
  `<table><tr><td width="49%">${picture('stats', 'GitHub activity statistics')}</td><td width="49%">${picture('languages', 'Programming language distribution')}</td></tr></table>`,
  ``,
  picture('streak', 'Contribution calendar and streak statistics'),
  ``,
  picture('projectsHeading', 'Selected work heading'),
  ``,
  `<table>${projectRows.join('')}</table>`,
  ...(spotlight ? [``, picture('spotlight', `${spotlight.name}: ${spotlight.description}`)] : []),
  ``,
  `<table><tr>${linkCells.join('')}</tr></table>`,
  ``,
  picture('footer', `${config.footer?.left ?? 'Haruki'} — ${config.footer?.right ?? ''}`),
  ``
];
await writeFile(join(root, 'README.md'), readmeLines.join('\n'));

// Auto-generate preview.html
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
    body{margin:0;background:#EAE9F2;color:#191822;font:14px system-ui,-apple-system,sans-serif;transition:background .2s,color .2s}
    .bar{position:sticky;top:0;z-index:10;background:#F7F7FB;padding:12px 20px;border-bottom:1px solid #D5D2E4;display:flex;justify-content:space-between;align-items:center}
    .bar button{padding:7px 14px;border:1px solid #D2C9EF;background:#ECE8F8;color:#493196;border-radius:8px;cursor:pointer;font-weight:600}
    .bar button.active{background:#7151CE;color:#fff;border-color:#7151CE}
    .wrap{max-width:1280px;margin:24px auto;padding:0 16px}
    .sheet{background:#FFFFFF;border:1px solid #D5D2E4;border-radius:14px;padding:24px;display:flex;flex-direction:column;gap:14px}
    .sheet img{display:block;width:100%;height:auto}
    .pair,.projects,.links{display:flex;justify-content:space-between;gap:2%;width:100%}
    .pair img,.projects .project{width:49%}
    .projects{flex-wrap:wrap;row-gap:14px}
    .links{gap:1.5%}
    .links > *{flex:1;min-width:0}
    .dark body{background:#08080C;color:#F1F2F7}
    .dark .bar{background:#0E0E14;color:#F1F2F7;border-color:#2B2A3B}
    .dark .bar button{background:#1C192D;color:#D5C8FB;border-color:#352F54}
    .dark .bar button.active{background:#8A6BE8;color:#fff;border-color:#8A6BE8}
    .dark .sheet{background:#0A0A0F;border-color:#2B2A3B}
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
    <strong>${esc(config.displayName)} // @${esc(config.githubUsername)} · Signature Edition</strong>
    <div>
      <button data-theme="light">Light</button>
      <button data-theme="dark" class="active">Dark</button>
    </div>
  </header>
  <div class="wrap">
    <main class="sheet">
      ${pCard('header', `${config.displayName} header`)}
      ${pCard('about', 'Profile dossier and focus pillars')}
      ${pCard('stack', 'Technology stack')}
      <div class="pair">
        ${pCard('stats', 'GitHub statistics')}
        ${pCard('languages', 'Language distribution')}
      </div>
      ${pCard('streak', 'Contribution calendar and streak')}
      ${pCard('projectsHeading', 'Selected work heading')}
      <div class="projects">${previewProjects}</div>
      ${spotlight ? pCard('spotlight', spotlight.name) : ''}
      <div class="links">${previewLinks}</div>
      ${pCard('footer', 'Haruki terminal footer')}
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
