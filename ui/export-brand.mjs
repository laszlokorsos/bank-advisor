// Export the same die and illustration that appear in the app. Run after build.py.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const html = readFileSync('public/index.html', 'utf8');
const mark = html.match(/<div class="brand"><svg[^>]*>([\s\S]+?)<\/svg>/)[1];
const dice = html.match(/<svg [^>]*class="art"[^>]*>([\s\S]+?)<\/svg>/)[1];
const svg = (width, height, content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${content}</svg>\n`;
function render(input, width) {
  const dir = mkdtempSync(join(tmpdir(), 'bank-assets-'));
  const file = join(dir, 'art.svg');
  writeFileSync(file, input);
  try {
    return execFileSync('inkscape', [
      file, '--export-area-page', '--export-type=png', '--export-width=' + width, '--export-filename=-',
    ], { maxBuffer: 4 * 1024 * 1024 });
  } finally {
    unlinkSync(file);
    rmdirSync(dir);
  }
}

const favicon = svg(40, 40, mark);
writeFileSync('public/favicon.svg', favicon);
execFileSync('magick', ['png:-', '-define', 'icon:auto-resize=48,32,16', 'public/favicon.ico'],
  {input: render(favicon, 256)});

for (const [file, size, scale, radius] of [
  ['apple-touch-icon', 180, 0.80, 0],
  ['icon-192', 192, 0.80, 8],
  ['icon-512', 512, 0.80, 8],
  ['icon-maskable', 512, 0.68, 0],
]) {
  const tile = svg(40, 40, `
    <defs><linearGradient id="tile" x2="0.7" y2="1">
      <stop stop-color="#33265d"/><stop offset="1" stop-color="#101019"/>
    </linearGradient></defs>
    <rect width="40" height="40" rx="${radius}" fill="url(#tile)"/>
    <g transform="translate(20 20) scale(${scale}) translate(-20 -20)">${mark}</g>`);
  writeFileSync('public/' + file + '.png', render(tile, size));
}

const card = svg(1200, 630, `
  <defs>
    <radialGradient id="background" cx=".76" cy=".48" r=".78">
      <stop stop-color="#492788"/><stop offset=".5" stop-color="#261c44"/><stop offset="1" stop-color="#101019"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#background)"/>
  <g transform="translate(590 143) scale(1.55)">${dice}</g>
  <g transform="translate(72 78) scale(1.6)">${mark}</g>
  <g font-family="Liberation Sans, sans-serif" fill="#faf8ff">
    <text x="152" y="126" font-size="46" font-weight="bold" letter-spacing="-1.6">Bank Advisor</text>
    <text x="72" y="298" font-size="90" font-weight="bold" letter-spacing="-4">Bank or <tspan fill="#72edc0">roll?</tspan></text>
    <text x="76" y="373" font-size="36" fill="#d8d1e9">Live scores and advice for</text>
    <text x="76" y="419" font-size="36" fill="#d8d1e9">the dice game Bank.</text>
    <text x="77" y="538" font-size="26" font-weight="bold" fill="#bda5ff" letter-spacing="1.5">2–12 PLAYERS   ·   15 ROUNDS</text>
  </g>`);
writeFileSync('public/share.png', render(card, 1200));
