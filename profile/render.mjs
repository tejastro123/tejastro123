import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const cardsDir = path.join(here, 'cards');
const config = JSON.parse(await fs.readFile(path.join(here, 'config.json'), 'utf8'));

async function optionalImport(name) {
  try { return await import(name); }
  catch { return null; }
}

const sharpModule = await optionalImport('sharp');
const sharp = sharpModule?.default ?? sharpModule;
const iconsModule = await optionalImport('simple-icons');
const subsetModule = await optionalImport('subset-font');
const subsetFont = subsetModule?.default ?? subsetModule;

const SAMPLE = {
  source: 'sample',
  sample: true,
  profile: { login: config.githubUsername, name: config.fullName, followers: null, repos: null },
  stats: { commits: 186, pullRequests: 24, issues: 17, stars: 52, repos: 58, followers: 214 },
  contributions: {
    total: 642,
    currentStreak: 3,
    longestStreak: 16,
    longestStreakStart: null,
    longestStreakEnd: null,
    days: []
  },
  languages: [
    { name: 'Python', percent: 42, color: '#3572A5' },
    { name: 'TypeScript', percent: 21, color: '#3178C6' },
    { name: 'JavaScript', percent: 13, color: '#F1E05A' },
    { name: 'C++', percent: 10, color: '#F34B7D' },
    { name: 'CSS', percent: 7, color: '#663399' },
    { name: 'HTML', percent: 4, color: '#E34C26' },
    { name: 'Other', percent: 3, color: '#A98F8B' }
  ],
  projects: []
};

function isoDay(date) { return date.toISOString().slice(0, 10); }
function seededValue(seed) {
  const hash = createHash('sha256').update(String(seed)).digest();
  return hash[0] / 255;
}

if (!SAMPLE.contributions.days.length) {
  const today = new Date();
  for (let offset = 364; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));
    const roll = seededValue(`${config.githubUsername}-${isoDay(date)}`);
    const weekday = date.getUTCDay();
    const count = roll > 0.76 ? Math.max(1, Math.floor((roll - 0.70) * 28) + (weekday === 0 || weekday === 6 ? 0 : 1)) : 0;
    SAMPLE.contributions.days.push({ date: isoDay(date), count, level: count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : count < 10 ? 3 : 4 });
  }
  let longest = 0;
  let run = 0;
  let current = 0;
  let bestStart = null;
  let bestEnd = null;
  let start = null;
  for (const day of SAMPLE.contributions.days) {
    if (day.count > 0) {
      if (!run) start = day.date;
      run += 1;
      if (run > longest) { longest = run; bestStart = start; bestEnd = day.date; }
    } else run = 0;
  }
  SAMPLE.contributions.longestStreak = longest;
  SAMPLE.contributions.longestStreakStart = bestStart;
  SAMPLE.contributions.longestStreakEnd = bestEnd;
  let liveRun = 0;
  let cursor = SAMPLE.contributions.days.length - 1;
  if (cursor >= 0 && SAMPLE.contributions.days[cursor].count === 0) cursor -= 1;
  while (cursor >= 0 && SAMPLE.contributions.days[cursor].count > 0) { liveRun += 1; cursor -= 1; }
  SAMPLE.contributions.currentStreak = liveRun;
  SAMPLE.contributions.total = SAMPLE.contributions.days.reduce((sum, day) => sum + day.count, 0);
}

let liveData = null;
try {
  liveData = JSON.parse(await fs.readFile(path.join(here, 'data', 'github.json'), 'utf8'));
} catch {
  liveData = null;
}
const data = liveData?.source === 'github-graphql' ? liveData : SAMPLE;
if (data === SAMPLE) {
  console.log('No live profile/data/github.json found. Rendering with labelled sample metrics and language mix.');
}

const escapeXml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
const fmt = value => Number(value ?? 0).toLocaleString('en-US');
const shortDate = value => value ? new Date(`${value}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '—';

function mixColor(a, b, t) {
  const pa = a.match(/[\da-f]{2}/gi).map(v => parseInt(v, 16));
  const pb = b.match(/[\da-f]{2}/gi).map(v => parseInt(v, 16));
  const vals = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `#${vals.map(v => v.toString(16).padStart(2, '0')).join('')}`;
}

function faceShades(theme) {
  const p = theme.squares;
  return [p[0], mixColor(p[0], p[1], .45), p[1], mixColor(p[1], p[2], .48), p[2], mixColor(p[2], p[4], .55), p[4]];
}

function fallbackAvatarLevel(x, y) {
  const head = ((x - 20) ** 2) / 105 + ((y - 17) ** 2) / 150 <= 1;
  const hair = y >= 5 && y <= 14 && Math.abs(x - 20) <= (y < 9 ? 9 : 11 - Math.floor((y - 9) * .55));
  const body = y >= 27 && y <= 39 && Math.abs(x - 20) <= 5 + Math.floor((y - 27) * .8);
  const eye = y === 18 && (x === 15 || x === 25);
  const nose = y >= 19 && y <= 22 && x === 20;
  const mouth = y === 24 && x >= 17 && x <= 23;
  if (eye || nose || mouth) return 6;
  if (hair) return 6;
  if (head) return y < 14 ? 5 : (x < 14 || x > 26 ? 3 : 4);
  if (body) return y > 33 ? 2 : 3;
  return 0;
}

async function loadAvatarPixels() {
  const photoPath = path.resolve(root, config.photoPath);
  if (sharp && await fs.access(photoPath).then(() => true).catch(() => false)) {
    const { data: pixels, info } = await sharp(photoPath)
      .rotate()
      .resize(40, 40, { fit: 'cover', position: 'attention' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const levels = [];
    for (let index = 0; index < info.width * info.height; index += 1) {
      const r = pixels[index * 3];
      const g = pixels[index * 3 + 1];
      const b = pixels[index * 3 + 2];
      const luminance = .2126 * r + .7152 * g + .0722 * b;
      levels.push(Math.max(0, Math.min(6, Math.round((255 - luminance) / 255 * 6))));
    }
    return { levels, hasPhoto: true };
  }
  return {
    levels: Array.from({ length: 40 * 40 }, (_, index) => fallbackAvatarLevel(index % 40, Math.floor(index / 40))),
    hasPhoto: false
  };
}

const avatar = await loadAvatarPixels();

const FONT_FALLBACK = "'JetBrains Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace";
async function fontFace(text) {
  const fontPath = path.resolve(root, config.fontPath);
  if (!subsetFont || !await fs.access(fontPath).then(() => true).catch(() => false)) return '';
  try {
    const original = await fs.readFile(fontPath);
    const chars = [...new Set(String(text ?? '') + '0123456789 .,;:!?@#$%&*+-_/()[]{}<>→—·×')].join('');
    const subset = await subsetFont(original, chars, { targetFormat: 'woff2' });
    return `@font-face{font-family:'JetBrains Mono';src:url(data:font/woff2;base64,${subset.toString('base64')}) format('woff2');font-weight:100 900;font-style:normal;font-display:swap;}`;
  } catch (error) {
    console.warn(`Font subset skipped: ${error.message}`);
    return '';
  }
}

function css(theme) {
  return `
    .mono{font-family:${FONT_FALLBACK}}
    .card{fill:${theme.card};stroke:${theme.border};stroke-width:2}
    .primary{fill:${theme.text}}
    .secondary{fill:${theme.secondary}}
    .muted{fill:${theme.secondary};opacity:.72}
    .micro{font-size:12px;letter-spacing:2px}
    .eyebrow{font-size:14px;letter-spacing:3px;font-weight:700}
    .heading{font-size:28px;font-weight:800;letter-spacing:-.8px}
    .body{font-size:17px}
    .small{font-size:14px}
    .tile{transform-box:fill-box;transform-origin:center;animation:square-cycle 12.8s ease-in-out infinite;animation-delay:calc(var(--i,0) * .0015s)}
    .flip{transform-box:fill-box;transform-origin:center;animation:flip-cycle 12.8s ease-in-out infinite;animation-delay:calc(var(--i,0) * .12s)}
    .branch{stroke-dasharray:420;stroke-dashoffset:420;animation:branch-draw 12.8s ease-in-out infinite}
    .sweep{animation:sweep-across 12.8s ease-in-out infinite;opacity:0}
    .number{font-weight:800;letter-spacing:-1.2px}
    @keyframes square-cycle{
      0%,18%{opacity:0;transform:translateY(-10px) scale(.58)}
      34%,75%{opacity:1;transform:translateY(0) scale(1)}
      82%,94%{opacity:0;transform:translateY(7px) scale(.58)}
      100%{opacity:1;transform:translateY(0) scale(1)}
    }
    @keyframes flip-cycle{
      0%,18%{opacity:0;transform:scaleX(.08)}
      34%,75%{opacity:1;transform:scaleX(1)}
      82%,94%{opacity:0;transform:scaleX(.08)}
      100%{opacity:1;transform:scaleX(1)}
    }
    @keyframes branch-draw{
      0%,10%{stroke-dashoffset:420}
      30%,76%{stroke-dashoffset:0}
      84%,100%{stroke-dashoffset:420}
    }
    @keyframes sweep-across{
      0%,42%{transform:translateX(-110%);opacity:0}
      48%{opacity:.55}
      60%{transform:translateX(110%);opacity:0}
      100%{transform:translateX(110%);opacity:0}
    }
    @media(prefers-reduced-motion:reduce){
      *,*::before,*::after{animation:none!important;transition:none!important}
      .tile,.flip{opacity:1!important;transform:none!important}
      .branch{stroke-dashoffset:0!important}
      .sweep{display:none!important}
    }
  `;
}

async function startSvg(width, height, mode, title, desc, fontText = '') {
  const theme = config.theme[mode];
  const fontCss = await fontFace(fontText);
  return {
    theme,
    open: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">
      <title id="title">${escapeXml(title)}</title><desc id="desc">${escapeXml(desc)}</desc>
      <defs>
        <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="${theme.card}" stop-opacity="0"/><stop offset=".45" stop-color="${theme.text}" stop-opacity=".2"/><stop offset="1" stop-color="${theme.card}" stop-opacity="0"/></linearGradient>
      </defs>
      <style>${fontCss}${css(theme)}</style>
      <rect class="card" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="22"/>
    `,
    close: `</svg>`
  };
}

function text(x, y, value, size = 17, cls = 'primary mono', extra = '') {
  return `<text x="${x}" y="${y}" class="${cls}" font-size="${size}" ${extra}>${escapeXml(value)}</text>`;
}
function wrapWords(value, maxChars = 60) {
  const words = String(value ?? '').split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
function rect(x, y, width, height, fill, radius = 4, cls = '', extra = '') {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" class="${cls}" ${extra}/>`;
}
function tileRect(x, y, size, fill, index, radius = 3, extra = '') {
  return rect(x, y, size, size, fill, radius, 'tile', `style="--i:${index}" ${extra}`);
}
function cardHeader(eyebrow, heading, theme, width = 1280) {
  return `${text(48, 48, eyebrow, 13, 'secondary mono eyebrow')}${text(48, 84, heading, 28, 'primary mono heading')}${rect(width - 76, 42, 28, 8, config.theme.accent, 4)}`;
}
function sampleTag(x, y, theme, label = 'SAMPLE DATA') {
  const width = label.length * 9 + 24;
  return `${rect(x, y - 17, width, 25, theme.squares[1], 12)}${text(x + 12, y, label, 10, 'primary mono micro')}`;
}

const glyphs = {
  T: ['11111','00100','00100','00100','00100','00100','00100'],
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  J: ['00111','00010','00010','00010','10010','10010','01100'],
  A: ['01110','10001','10001','11111','10001','10001','10001'],
  S: ['01111','10000','10000','01110','00001','00001','11110'],
  M: ['10001','11011','10101','10101','10001','10001','10001'],
  I: ['11111','00100','00100','00100','00100','00100','11111'],
  L: ['10000','10000','10000','10000','10000','10000','11111'],
  P: ['11110','10001','10001','11110','10000','10000','10000'],
  U: ['10001','10001','10001','10001','10001','10001','01110'],
  D: ['11110','10001','10001','10001','10001','10001','11110'],
  N: ['10001','11001','10101','10011','10001','10001','10001'],
  O: ['01110','10001','10001','10001','10001','10001','01110'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  C: ['01111','10000','10000','10000','10000','10000','01111'],
  G: ['01111','10000','10000','10111','10001','10001','01111'],
  H: ['10001','10001','10001','11111','10001','10001','10001']
};

function headerNameGrid(name, x, y, cell, gap, theme) {
  const chars = [...name.toUpperCase()].slice(0, 8);
  let out = '';
  let order = 0;
  let col = 0;
  const steps = cell + gap;
  const cols = chars.length * 6 - 1;
  for (let row = 0; row < 7; row += 1) {
    for (let c = 0; c < cols; c += 1) {
      const letterIndex = Math.floor(c / 6);
      const inLetterCol = c % 6;
      const char = chars[letterIndex];
      const on = inLetterCol < 5 && Boolean(glyphs[char]?.[row]?.[inLetterCol] === '1');
      const random = seededValue(`${name}-${row}-${c}`);
      const fill = on ? theme.squares[4] : (random > .84 ? theme.squares[1] : random > .66 ? theme.squares[0] : theme.card);
      if (on || fill !== theme.card) {
        out += tileRect(x + c * steps, y + row * steps, cell, fill, order, 2);
      }
      order += 1;
    }
  }
  const width = cols * steps - gap;
  const height = 7 * steps - gap;
  out += `<rect class="sweep" x="${x - 30}" y="${y - 12}" width="${width + 60}" height="${height + 24}" fill="url(#fade)"/>`;
  return out;
}

function iconSvg(iconName, x, y, size, color, fallbackLabel = '') {
  const icon = iconsModule?.[iconName];
  if (icon?.path) {
    return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path fill="${color}" d="${icon.path}"/></svg>`;
  }
  const letter = escapeXml((fallbackLabel || iconName || '?').replace(/^si/, '').slice(0, 1).toUpperCase());
  return `<g transform="translate(${x},${y})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="${size - 4}" height="${size - 4}" rx="5"/><path d="M${size * .27} ${size * .64}L${size * .45} ${size * .36}L${size * .7} ${size * .64}"/><circle cx="${size * .68}" cy="${size * .31}" r="2"/></g>${text(x + size * .42, y + size * .73, letter, Math.max(10, size * .24), 'primary mono')}`;
}

function avatarGrid(theme) {
  const shades = faceShades(theme);
  let out = '';
  let index = 0;
  const cell = 7;
  const gap = 2;
  const step = cell + gap;
  for (let y = 0; y < 40; y += 1) {
    for (let x = 0; x < 40; x += 1) {
      const level = avatar.levels[index];
      if (level > 0) {
        const fill = shades[Math.min(6, level)];
        out += tileRect(56 + x * step, 26 + y * step, cell, fill, index, 2);
      } else {
        const sparkle = seededValue(`avatar-${x}-${y}`) > .92;
        if (sparkle) out += tileRect(56 + x * step, 26 + y * step, cell, theme.squares[0], index, 2);
      }
      index += 1;
    }
  }
  return out;
}

function renderHeader(mode) {
  const theme = config.theme[mode];
  const fontText = `BUILDING AT THE EDGE OF PHYSICS CODE LOC ${config.fullName} ${config.shortName} ${config.role} ${config.location} PHOTO NOT SET 40 PIXEL PORTRAIT`;
  return startSvg(1280, 420, mode, `${config.fullName} · square pixel profile`, `${config.role} Based in ${config.location}. Portrait and name rendered as contribution squares.`, fontText).then(({ open, close }) => {
    let out = open;
    out += `<g>${avatarGrid(theme)}</g>`;
    out += text(60, 410, avatar.hasPhoto ? '40 × 40 PIXEL PORTRAIT' : 'PHOTO NOT SET  ·  ADD profile/photo.jpg', 10, 'secondary mono micro');
    out += `<path d="M486 42V378" stroke="${theme.border}" stroke-width="2"/>`;
    out += text(548, 62, 'BUILDING AT THE EDGE OF PHYSICS × CODE', 12, 'secondary mono eyebrow');
    out += headerNameGrid(config.shortName, 550, 112, 16, 4, theme);
    out += text(550, 296, config.fullName, 17, 'primary mono');
    const roleLines = wrapWords(config.role, 58).slice(0, 2);
    roleLines.forEach((line, index) => { out += text(550, 330 + index * 25, line, 14, 'secondary mono'); });
    out += text(550, 386, `LOC / ${config.location.toUpperCase()}`, 12, 'primary mono');
    out += text(1170, 392, '@' + config.githubUsername, 12, 'secondary mono', 'text-anchor="end"');
    return out + close;
  });
}

function renderAbout(mode) {
  const fontText = `01 ABOUT A short git log commit branch 4 commits newest first messages profile config HEAD main ${config.about.map(item => `${item.message} ${item.date}`).join(' ')}`;
  return startSvg(1280, 330, mode, 'About · commit log', 'A git-log-inspired timeline of current work, learning, shipped work and foundations.', fontText).then(({ theme, open, close }) => {
    let out = open + cardHeader('01 / ABOUT', 'A short git log', theme);
    out += text(48, 113, 'commit  branch', 11, 'secondary mono micro');
    out += `<path class="branch" d="M76 128V292" stroke="${config.theme.accent}" stroke-width="3" fill="none"/>`;
    config.about.slice(0, 4).forEach((item, index) => {
      const y = 145 + index * 48;
      const hash = createHash('sha1').update(item.message).digest('hex').slice(0, 7);
      out += tileRect(68, y - 7, 16, theme.squares[Math.min(4, index + 1)], index, 3);
      out += text(112, y + 4, hash, 13, 'secondary mono');
      const suffix = index === 0 ? '  (HEAD -> main)' : '';
      out += text(205, y + 4, item.message + suffix, 17, 'primary mono');
      out += text(1190, y + 4, item.date, 12, 'secondary mono', 'text-anchor="end"');
    });
    out += text(48, 310, '4 commits · newest first · messages come from profile/config.json', 11, 'muted mono');
    return out + close;
  });
}

function renderStack(mode) {
  const fontText = `02 STACK Tools I build with 16 tools 2 rows 8 per row ${config.stack.map(item => item.name).join(' ')}`;
  return startSvg(1280, 365, mode, 'Stack · technology tiles', 'Sixteen tools, shown as two rows of eight logo tiles.', fontText).then(({ theme, open, close }) => {
    let out = open + cardHeader('02 / STACK', 'Tools I build with', theme);
    config.stack.slice(0, 16).forEach((item, index) => {
      const col = index % 8;
      const row = Math.floor(index / 8);
      const x = 50 + col * 148;
      const y = 115 + row * 112;
      const fill = theme.squares[index % 2 === 0 ? 0 : 1];
      out += `<g class="flip" style="--i:${index}">${rect(x, y, 132, 88, fill, 12)}<rect x="${x}" y="${y}" width="132" height="88" rx="12" fill="none" stroke="${theme.border}" stroke-width="1.5"/>`;
      out += iconSvg(item.icon, x + 49, y + 12, 34, config.theme.accent, item.name);
      out += text(x + 66, y + 72, item.name, 13, 'primary mono', 'text-anchor="middle"');
      out += `</g>`;
    });
    out += text(50, 349, '16 TOOLS  /  2 ROWS  /  8 PER ROW', 11, 'secondary mono micro');
    return out + close;
  });
}

function renderStats(mode) {
  const stats = data.stats;
  const metrics = [
    ['COMMITS', stats.commits],
    ['PULL REQUESTS', stats.pullRequests],
    ['ISSUES', stats.issues],
    ['STARS', stats.stars],
    ['REPOS', stats.repos]
  ];
  const fontText = `03 ACTIVITY Signal in squares ${metrics.map(([label, value]) => `${label} ${fmt(value)}`).join(' ')} GITHUB STATS SAMPLE DATA FOLLOWERS LAST DAYS UPDATED LIVE ILLUSTRATIVE COUNTS`;
  return startSvg(630, 420, mode, 'GitHub stats · block towers', 'Commit, pull request, issue, star and repository counts shown as logarithmic towers.', fontText).then(({ theme, open, close }) => {
    let out = open + cardHeader('03 / ACTIVITY', 'Signal, in squares', theme, 630);
    if (data.sample) out += sampleTag(418, 48, theme);
    const max = Math.max(1, ...metrics.map(([, value]) => Number(value ?? 0)));
    const baseY = 342;
    const blockH = 7;
    metrics.forEach(([label, rawValue], index) => {
      const value = Number(rawValue ?? 0);
      const blocks = value > 0 ? Math.max(2, Math.round(Math.log1p(value) / Math.log1p(max) * 18)) : 1;
      const x = 54 + index * 112;
      out += text(x + 25, 124, fmt(value), 18, 'primary mono number', 'text-anchor="middle"');
      for (let block = 0; block < blocks; block += 1) {
        const fill = theme.squares[Math.min(4, Math.floor((block / Math.max(1, blocks - 1)) * 4))];
        out += tileRect(x, baseY - (block + 1) * 10, 50, fill, index * 25 + block, 3);
      }
      out += text(x + 25, 370, label, 10, 'secondary mono micro', 'text-anchor="middle"');
    });
    const followerLabel = `FOLLOWERS ${fmt(stats.followers ?? 0)}`;
    out += text(48, 401, data.sample ? `${followerLabel} · SAMPLE COUNTS · LIVE VALUES APPEAR AFTER TOKEN FETCH` : `${followerLabel} · LAST 365 DAYS · UPDATED ${data.fetchedAt?.slice(0, 10) ?? 'LIVE'}`, 9, 'muted mono');
    return out + close;
  });
}

function allocatePercentages(languages) {
  const source = languages?.length ? languages : SAMPLE.languages;
  const total = source.reduce((sum, item) => sum + Math.max(0, Number(item.percent ?? 0)), 0);
  const normalized = source.map(item => ({
    ...item,
    exact: total ? Math.max(0, Number(item.percent ?? 0)) / total * 100 : 0
  }));
  const floors = normalized.map(item => Math.floor(item.exact));
  let remaining = 100 - floors.reduce((a, b) => a + b, 0);
  const order = normalized.map((item, index) => ({ index, fraction: item.exact - floors[index] })).sort((a, b) => b.fraction - a.fraction);
  for (let i = 0; i < remaining; i += 1) floors[order[i % order.length].index] += 1;
  return normalized.map((item, index) => ({ ...item, squares: floors[index] }));
}

function renderLanguages(mode) {
  const languages = allocatePercentages(data.languages);
  const fontText = `04 LANGUAGES Code in 100 squares 1 tile equals 1 percent of language by bytes ${languages.map(item => `${item.name} ${Math.round(item.exact)} percent`).join(' ')} SAMPLE DATA`;
  return startSvg(630, 420, mode, 'Languages · 100 square distribution', 'One square represents one percent of total code size, grouped by language.', fontText).then(({ theme, open, close }) => {
    let out = open + cardHeader('04 / LANGUAGES', 'Code, in 100 squares', theme, 630);
    if (data.sample) out += sampleTag(418, 48, theme);
    const x0 = 48, y0 = 118, size = 19, gap = 5;
    const colors = new Map(languages.map(item => [item.name, item.color || theme.squares[3]]));
    const buckets = [];
    for (const item of languages) for (let i = 0; i < item.squares; i += 1) buckets.push(item.name);
    while (buckets.length < 100) buckets.push('Other');
    let index = 0;
    for (let row = 0; row < 10; row += 1) {
      for (let col = 0; col < 10; col += 1) {
        const name = buckets[index] ?? 'Other';
        out += tileRect(x0 + col * (size + gap), y0 + row * (size + gap), size, colors.get(name) ?? theme.squares[1], index, 4);
        index += 1;
      }
    }
    const legend = languages.length <= 7 ? languages : [
      ...languages.slice(0, 6),
      { name: 'Other', exact: languages.slice(6).reduce((sum, item) => sum + item.exact, 0), color: theme.squares[1] }
    ];
    legend.forEach((item, i) => {
      const y = 132 + i * 34;
      out += rect(330, y - 11, 13, 13, item.color || theme.squares[3], 3);
      out += text(354, y, item.name, 13, 'primary mono');
      out += text(570, y, `${Math.round(item.exact)}%`, 13, 'secondary mono', 'text-anchor="end"');
    });
    out += text(48, 389, '1 TILE = 1% OF LANGUAGE BY BYTES', 10, 'secondary mono micro');
    return out + close;
  });
}

function renderStreak(mode) {
  const days = [...(data.contributions?.days ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const padded = [...days];
  while (padded.length < 371) padded.push({ date: '', count: 0, level: 0 });
  const longestStart = data.contributions?.longestStreakStart;
  const longestEnd = data.contributions?.longestStreakEnd;
  const longest = Number(data.contributions?.longestStreak ?? 0);
  const current = Number(data.contributions?.currentStreak ?? 0);
  const total = Number(data.contributions?.total ?? 0);
  const fontText = `05 STREAK A year of showing up ${fmt(total)} TOTAL CONTRIBUTIONS ${current} DAYS CURRENT STREAK ${longest} DAYS LONGEST STREAK ${shortDate(longestStart)} ${shortDate(longestEnd)} OUTLINE LONGEST STREAK EACH SQUARE ONE DAY SAMPLE DATA`;
  return startSvg(1280, 330, mode, 'Contribution streak · full year graph', 'A full contribution calendar, current streak, longest streak and date range.', fontText).then(({ theme, open, close }) => {
    let out = open + cardHeader('05 / STREAK', 'A year of showing up', theme);
    if (data.sample) out += sampleTag(1080, 48, theme);
    const x0 = 54, y0 = 128, cell = 12, gap = 4, step = cell + gap;
    const levelColors = theme.squares;
    padded.slice(0, 371).forEach((day, index) => {
      const col = Math.floor(index / 7);
      const row = index % 7;
      const level = Math.max(0, Math.min(4, Number(day.level ?? 0)));
      const inLongest = Boolean(day.date && longestStart && longestEnd && day.date >= longestStart && day.date <= longestEnd);
      const extra = inLongest ? `stroke="${config.theme.accent}" stroke-width="1.7"` : '';
      out += tileRect(x0 + col * step, y0 + row * step, cell, levelColors[level], index, 2, extra);
    });
    const rightX = 1000;
    out += `<path d="M960 100V287" stroke="${theme.border}" stroke-width="2"/>`;
    out += text(rightX, 138, fmt(total), 34, 'primary mono number');
    out += text(rightX, 162, 'TOTAL CONTRIBUTIONS', 10, 'secondary mono micro');
    out += text(rightX, 212, `${current} DAYS`, 22, 'primary mono number');
    out += text(rightX, 234, 'CURRENT STREAK', 10, 'secondary mono micro');
    out += text(rightX, 278, `${longest} DAYS`, 22, 'primary mono number');
    out += text(rightX, 300, 'LONGEST STREAK', 10, 'secondary mono micro');
    out += text(54, 289, longest ? `LONGEST RUN  ${shortDate(longestStart)} — ${shortDate(longestEnd)}` : 'LONGEST RUN  AWAITING LIVE DATA', 11, 'secondary mono');
    out += text(54, 310, 'OUTLINE = LONGEST STREAK  ·  EACH SQUARE = ONE DAY', 9, 'muted mono');
    return out + close;
  });
}

function renderProjectsHeading(mode) {
  const fontText = '06 PROJECTS Selected builds FOUR REPOSITORIES BUILT IN PUBLIC';
  return startSvg(1280, 128, mode, 'Projects · selected builds', 'A small heading card introducing four featured repositories.', fontText).then(({ theme, open, close }) => {
    let out = open;
    out += text(48, 45, '06 / PROJECTS', 12, 'secondary mono eyebrow');
    out += text(48, 89, 'Selected builds', 30, 'primary mono heading');
    out += text(450, 80, 'FOUR REPOSITORIES  /  BUILT IN PUBLIC', 13, 'secondary mono');
    for (let i = 0; i < 28; i += 1) out += tileRect(1135 + (i % 7) * 16, 40 + Math.floor(i / 7) * 16, 11, theme.squares[(i % 5)], i, 3);
    return out + close;
  });
}

function languageForProject(name) {
  const fromLive = data.projects?.find(item => item.name.toLowerCase() === name.toLowerCase());
  return fromLive?.language ?? null;
}
function renderProject(project, index, mode) {
  const fromLive = data.projects?.find(item => item.name.toLowerCase() === project.name.toLowerCase());
  const language = fromLive?.language ?? project.language ?? null;
  const languageColor = fromLive?.languageColor || null;
  const fontText = `REPO OPEN REPOSITORY LANGUAGE ON LIVE SYNC ${project.name} ${project.description} ${project.tags.join(' ')} ${language ?? ''}`;
  return startSvg(630, 238, mode, `${project.name} · selected GitHub repository`, project.description, fontText).then(({ theme, open, close }) => {
    let out = open;
    out += text(42, 42, `REPO 0${index + 1} / 04`, 11, 'secondary mono eyebrow');
    out += text(42, 83, project.name, project.name.length > 15 ? 22 : 27, 'primary mono heading');
    const descriptionLines = wrapWords(project.description, 70).slice(0, 2);
    descriptionLines.forEach((line, lineIndex) => { out += text(42, 121 + lineIndex * 21, line, 12, 'secondary mono'); });
    out += rect(42, 169, 10, 10, languageColor || config.theme.accent, 5);
    out += text(60, 179, language ? language.toUpperCase() : 'LANGUAGE ON LIVE SYNC', 10, 'secondary mono micro');
    project.tags.slice(0, 3).forEach((tag, tagIndex) => {
      const width = Math.max(68, tag.length * 8 + 22);
      const x = 42 + tagIndex * 150;
      out += rect(x, 198, width, 24, theme.squares[tagIndex % 2], 7);
      out += text(x + width / 2, 214, tag, 9, 'primary mono micro', 'text-anchor="middle"');
    });
    out += `<path d="M572 29h16v16M588 29L570 47" fill="none" stroke="${theme.text}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    return out + close;
  });
}

function renderLink(link, index, mode) {
  const fontText = `OPEN LINK ${link.name} ${link.label}`;
  return startSvg(286, 108, mode, `${link.name} link`, `Open ${link.name}: ${link.label}.`, fontText).then(({ theme, open, close }) => {
    let out = open;
    out += iconSvg(link.icon, 24, 27, 36, config.theme.accent, link.name);
    out += text(77, 48, link.name.toUpperCase(), 12, 'secondary mono eyebrow');
    out += text(77, 74, link.label, 13, 'primary mono');
    for (let i = 0; i < 6; i += 1) out += tileRect(190 + i * 12, 88, 6, theme.squares[(i + index) % 5], i, 2);
    out += `<path d="M250 62h12v12M262 62L247 77" fill="none" stroke="${theme.text}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
    return out + close;
  });
}

function renderFooter(mode) {
  const fontText = '07 DEPLOY git push origin main EVERYTHING UP TO DATE TEJAS MAIN';
  return startSvg(1280, 178, mode, 'Everything up-to-date · footer', 'A terminal-style git push command, square progress bar and completion message.', fontText).then(({ theme, open, close }) => {
    let out = open;
    out += text(48, 45, '07 / DEPLOY', 12, 'secondary mono eyebrow');
    out += text(48, 88, '$ git push origin main', 22, 'primary mono');
    const startX = 48, y = 111, size = 14, gap = 5;
    for (let i = 0; i < 56; i += 1) {
      out += tileRect(startX + i * (size + gap), y, size, theme.squares[Math.min(4, Math.floor(i / 12))], i, 3);
    }
    out += text(48, 157, 'EVERYTHING UP-TO-DATE', 12, 'primary mono eyebrow');
    out += text(1230, 157, 'TEJAS / MAIN', 11, 'secondary mono', 'text-anchor="end"');
    return out + close;
  });
}

function picture(baseName, alt, width = '100%') {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${baseName}.dark.svg"><img src="profile/cards/${baseName}.light.svg" width="${width}" alt="${escapeXml(alt)}"></picture>`;
}
function linkPicture(url, baseName, alt, width = '100%') {
  return `<a href="${escapeXml(url)}">${picture(baseName, alt, width)}</a>`;
}

async function writeCard(baseName, renderer) {
  for (const mode of ['light', 'dark']) {
    const svg = await renderer(mode);
    const target = path.join(cardsDir, `${baseName}.${mode}.svg`);
    await fs.writeFile(target, svg, 'utf8');
  }
}

await fs.mkdir(cardsDir, { recursive: true });

await writeCard('header', renderHeader);
await writeCard('about', renderAbout);
await writeCard('stack', renderStack);
await writeCard('stats', renderStats);
await writeCard('languages', renderLanguages);
await writeCard('streak', renderStreak);
await writeCard('projects-heading', renderProjectsHeading);
for (let index = 0; index < config.projects.length; index += 1) {
  const project = config.projects[index];
  await writeCard(`project-${index + 1}`, mode => renderProject(project, index, mode));
}
for (let index = 0; index < config.links.length; index += 1) {
  const link = config.links[index];
  await writeCard(`link-${index + 1}`, mode => renderLink(link, index, mode));
}
await writeCard('footer', renderFooter);

const readme = `<!-- Generated by profile/render.mjs. Edit profile/config.json, not this file. -->\n\n${picture('header', 'TEJAS pixel portrait and name rendered as a contribution-square grid, with role and location.')}\n\n${picture('about', 'A git log showing four commits about current work, learning, shipped work and foundations.')}\n\n${picture('stack', 'Sixteen technology logo tiles arranged in two rows of eight.')}\n\n<table><tr><td width="49%">\n\n${picture('stats', 'GitHub commits, pull requests, issues, stars and repositories as block towers.')}\n\n</td><td width="49%">\n\n${picture('languages', 'A 10 by 10 grid where each square represents one percent of the code language mix.')}\n\n</td></tr></table>\n\n${picture('streak', 'A year of daily GitHub contribution squares with total contributions, current streak and longest streak.')}\n\n${picture('projects-heading', 'Selected projects heading card.')}\n\n<table><tr><td width="49%">\n\n${linkPicture(config.projects[0].url, 'project-1', `${config.projects[0].name}: ${config.projects[0].description}`)}\n\n</td><td width="49%">\n\n${linkPicture(config.projects[1].url, 'project-2', `${config.projects[1].name}: ${config.projects[1].description}`)}\n\n</td></tr><tr><td width="49%">\n\n${linkPicture(config.projects[2].url, 'project-3', `${config.projects[2].name}: ${config.projects[2].description}`)}\n\n</td><td width="49%">\n\n${linkPicture(config.projects[3].url, 'project-4', `${config.projects[3].name}: ${config.projects[3].description}`)}\n\n</td></tr></table>\n\n<table><tr>${config.links.map((link, index) => `<td width="23%">${linkPicture(link.url, `link-${index + 1}`, `${link.name}: ${link.label}`)}</td>`).join('')}</tr></table>\n\n${picture('footer', 'Terminal footer showing git push origin main, a square progress bar and Everything up-to-date.')}\n`;
await fs.writeFile(path.join(root, 'README.md'), readme, 'utf8');

let previewHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TEJAS · Square Profile Preview</title>
<style>
:root{color-scheme:dark;--page:#0b0809;--panel:#140a0b;--text:#fbf3ec;--muted:#a98f8b;--stroke:#2e1a1c;--accent:#e1141a}
*{box-sizing:border-box}body{margin:0;background:var(--page);color:var(--text);font:14px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace}
header{max-width:1320px;margin:0 auto;padding:28px 24px 18px;display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap}
h1{font-size:16px;letter-spacing:.14em;margin:0 0 4px}p{margin:0;color:var(--muted);font-size:12px}
.controls{display:flex;gap:8px;flex-wrap:wrap}button{border:1px solid var(--stroke);border-radius:9px;background:var(--panel);color:var(--text);font:inherit;padding:9px 14px;cursor:pointer}button[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset}
main{max-width:1320px;margin:0 auto;padding:0 20px 48px}.theme-view{display:none}.theme-view.active{display:block}.card{margin:14px 0}.card img{width:100%;height:auto;display:block;border-radius:22px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}.projects{display:grid;grid-template-columns:1fr 1fr;gap:12px}.links{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.card a{display:block}.caption{margin:18px 0 8px;color:var(--muted);letter-spacing:.15em;font-size:11px}
body.light{color-scheme:light;--page:#f4e9e3;--panel:#fbf3ec;--text:#1e0b0c;--muted:#7a5e5a;--stroke:#ead3cc}
body.light .card img{box-shadow:0 6px 20px #5b1b1710}
@media(max-width:780px){.pair,.projects{grid-template-columns:1fr}.links{grid-template-columns:1fr 1fr}header{padding-top:18px}main{padding:0 10px 28px}}
</style>
</head>
<body>
<header><div><h1>TEJAS / CONTRIBUTION SQUARES</h1><p>Animated SVG cards · README width 1280 px · light and dark themes</p></div>
<div class="controls"><button data-mode="dark" aria-pressed="true">Dark mode</button><button data-mode="light" aria-pressed="false">Light mode</button><button data-mode="both" aria-pressed="false">Compare</button></div></header>
<main>
<div class="theme-view active" data-theme="dark">
<div class="card"><img src="profile/cards/header.dark.svg" alt="Dark header card"></div>
<div class="card"><img src="profile/cards/about.dark.svg" alt="Dark about commit log card"></div>
<div class="card"><img src="profile/cards/stack.dark.svg" alt="Dark technology stack card"></div>
<div class="pair"><div class="card"><img src="profile/cards/stats.dark.svg" alt="Dark GitHub stats card"></div><div class="card"><img src="profile/cards/languages.dark.svg" alt="Dark language grid card"></div></div>
<div class="card"><img src="profile/cards/streak.dark.svg" alt="Dark contribution calendar card"></div>
<div class="card"><img src="profile/cards/projects-heading.dark.svg" alt="Dark projects heading card"></div>
<div class="projects">${config.projects.map((_, i) => `<div class="card"><img src="profile/cards/project-${i + 1}.dark.svg" alt="Dark project card ${i + 1}"></div>`).join('')}</div>
<div class="links">${config.links.map((_, i) => `<div class="card"><img src="profile/cards/link-${i + 1}.dark.svg" alt="Dark social link card ${i + 1}"></div>`).join('')}</div>
<div class="card"><img src="profile/cards/footer.dark.svg" alt="Dark footer card"></div>
</div>
<div class="theme-view" data-theme="light">
<div class="card"><img src="profile/cards/header.light.svg" alt="Light header card"></div>
<div class="card"><img src="profile/cards/about.light.svg" alt="Light about commit log card"></div>
<div class="card"><img src="profile/cards/stack.light.svg" alt="Light technology stack card"></div>
<div class="pair"><div class="card"><img src="profile/cards/stats.light.svg" alt="Light GitHub stats card"></div><div class="card"><img src="profile/cards/languages.light.svg" alt="Light language grid card"></div></div>
<div class="card"><img src="profile/cards/streak.light.svg" alt="Light contribution calendar card"></div>
<div class="card"><img src="profile/cards/projects-heading.light.svg" alt="Light projects heading card"></div>
<div class="projects">${config.projects.map((_, i) => `<div class="card"><img src="profile/cards/project-${i + 1}.light.svg" alt="Light project card ${i + 1}"></div>`).join('')}</div>
<div class="links">${config.links.map((_, i) => `<div class="card"><img src="profile/cards/link-${i + 1}.light.svg" alt="Light social link card ${i + 1}"></div>`).join('')}</div>
<div class="card"><img src="profile/cards/footer.light.svg" alt="Light footer card"></div>
</div>
<div class="theme-view" data-theme="both">
<div class="caption">DARK MODE</div>
<div class="card"><img src="profile/cards/header.dark.svg" alt="Dark header preview"></div><div class="card"><img src="profile/cards/stats.dark.svg" alt="Dark stats preview"></div><div class="card"><img src="profile/cards/languages.dark.svg" alt="Dark languages preview"></div>
<div class="caption">LIGHT MODE</div>
<div class="card"><img src="profile/cards/header.light.svg" alt="Light header preview"></div><div class="card"><img src="profile/cards/stats.light.svg" alt="Light stats preview"></div><div class="card"><img src="profile/cards/languages.light.svg" alt="Light languages preview"></div>
</div>
</main>
<script>
const buttons=[...document.querySelectorAll('button[data-mode]')];
const views=[...document.querySelectorAll('.theme-view')];
buttons.forEach(button=>button.addEventListener('click',()=>{
  const mode=button.dataset.mode;
  document.body.classList.toggle('light',mode==='light');
  views.forEach(view=>view.classList.toggle('active',view.dataset.theme===mode));
  buttons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
}));
</script>
</body></html>`;
const cardNames = ['header', 'about', 'stack', 'stats', 'languages', 'streak', 'projects-heading', 'footer', ...config.projects.map((_, i) => `project-${i + 1}`), ...config.links.map((_, i) => `link-${i + 1}`)];
for (const mode of ['light', 'dark']) {
  for (const name of cardNames) {
    const svg = await fs.readFile(path.join(cardsDir, `${name}.${mode}.svg`));
    const source = `src=\"profile/cards/${name}.${mode}.svg\"`;
    const embedded = `src=\"data:image/svg+xml;base64,${svg.toString('base64')}\"`;
    previewHtml = previewHtml.replaceAll(source, embedded);
  }
}
await fs.writeFile(path.join(root, 'preview.html'), previewHtml, 'utf8');

console.log(`Rendered ${await fs.readdir(cardsDir).then(files => files.length)} SVG cards in light and dark themes.`);
console.log('Wrote README.md and preview.html.');
if (!sharp) console.warn('Optional dependency sharp is not installed here; add profile/photo.jpg and run npm install to enable photo sampling.');
if (!iconsModule) console.warn('Optional dependency simple-icons is not installed here; SVGs use built-in line-icon fallbacks.');
if (!subsetFont) console.warn('Optional dependency subset-font is not installed here; add JetBrains Mono and run npm install to embed per-card subsets.');
