// Regenerates PNG icons and the social-sharing image from SVG sources.
// Run with: node scripts/generate-images.mjs   (uses sharp, installed with Astro)
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';

const iconSvg = (await readFile(new URL('../public/favicon.svg', import.meta.url), 'utf8'))
  // Static PNGs can't follow the colour scheme; keep the light-mode colours.
  .replace(/@media[^}]*}[^}]*}/, '');

await sharp(Buffer.from(iconSvg)).resize(32, 32).png().toFile('public/favicon-32.png');
await sharp(Buffer.from(iconSvg)).resize(180, 180).png().toFile('public/apple-touch-icon.png');

const ticks = Array.from({ length: 60 }, (_, i) => {
  const x = 20 + i * 20;
  return `<path d="M${x} 584 l8 14" stroke="#9a7431" stroke-width="2.5" stroke-linecap="round"/>`;
}).join('');

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse">
      <path d="M28 0H0V28" fill="none" stroke="#7b8d72" stroke-opacity="0.16"/>
    </pattern>
  </defs>
  <rect width="1200" height="630" fill="#f3eee2"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <path d="M0 591 H1200" stroke="#8a6d47" stroke-width="1.5"/>${ticks}
  <g transform="translate(90 120) scale(4.2)">
    <path d="M6.5 4.5h19a3.5 3.5 0 0 1 3.5 3.5v11.5a3.5 3.5 0 0 1-3.5 3.5H14.5l-6.5 5.5V23H6.5A3.5 3.5 0 0 1 3 19.5V8a3.5 3.5 0 0 1 3.5-3.5Z" fill="none" stroke="#23432f" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M6.5 13.75h19" stroke="#8a6d47" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M8.5 11.5l2 4.5M12.5 11.5l2 4.5M16.5 11.5l2 4.5M20.5 11.5l2 4.5" stroke="#9a7431" stroke-width="1.4" stroke-linecap="round"/>
  </g>
  <text x="90" y="345" font-family="Georgia, 'Times New Roman', serif" font-size="104" fill="#1d211e" letter-spacing="-3">Give Him <tspan font-style="italic" fill="#23432f">a Voice.</tspan></text>
  <text x="94" y="420" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="#3a413c">Frankenstein’s creature in the 1818 novel, the 1931 film,</text>
  <text x="94" y="462" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="#3a413c">and an AI-powered robot that lets him speak again.</text>
  <text x="94" y="530" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="700" letter-spacing="4" fill="#765416">A COLLEGE CREATIVE TECHNOLOGY PROJECT</text>
</svg>`;

await sharp(Buffer.from(og)).png().toFile('public/og-image.png');
console.log('Generated favicon-32.png, apple-touch-icon.png, og-image.png');
