'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

const css = fs.readFileSync('css/supernatural-line-cards-v144.css', 'utf8');
const home = fs.readFileSync('js/modules/home_v132.js', 'utf8');
const categories = [
  'vampire', 'werewolf', 'mage', 'changeling', 'promethean',
  'geist', 'mummy', 'demon', 'other'
];

for (const category of categories) {
  const asset = `assets/art/nature-${category}-v190.svg`;
  assert.ok(fs.existsSync(asset), `Missing original supernatural artwork: ${asset}`);
  const svg = fs.readFileSync(asset, 'utf8');
  assert.match(svg, /^<svg\b/, `${asset} must be a standalone SVG image`);
  assert.match(css, new RegExp(`\\[data-nature="${category}"\\]\\s*\\{[^}]*--nature-art: url\\("\\.\\./assets/art/nature-${category}-v190\\.svg"\\)`),
    `Category ${category} must use its own background artwork`);
  assert.ok(home.includes(`data-nature="${category}"`), `Home category card missing: ${category}`);
}

assert.match(css, /\.v144-nature-card::after[\s\S]*?background-image:[\s\S]*?var\(--nature-art\)/,
  'Artwork layer and contrast overlays must be applied to the card background');
assert.match(css, /@media \(max-width: 560px\)[\s\S]*?\.v144-nature-card/,
  'Artwork cards must have a mobile layout');
assert.match(css, /prefers-reduced-motion: reduce[\s\S]*?\.v144-nature-card::after/,
  'Artwork motion must respect reduced-motion preferences');
assert.ok(!css.includes('http://') && !css.includes('https://'),
  'Category artwork must remain locally hosted without third-party hotlinks');

console.log('CHRONUS supernatural category artwork QA: PASS');

assert.match(css, /\.v144-nature-card:focus-visible\\s*\\{[^}]*outline:/,
  'Nature cards must expose a visible keyboard focus indicator');
assert.match(css, /@media \\(max-width: 380px\\)/,
  'Nature cards must remain readable on narrow mobile screens');
assert.match(css, /@media \\(forced-colors: active\\)/,
  'Nature cards must provide a high-contrast mode');
