'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('css/frontend-foundation-v17.css', 'utf8');

assert(html.includes('css/frontend-foundation-v17.css'),
  'the shared frontend accessibility stylesheet must be loaded by the portal');
assert(css.includes(':focus-visible'),
  'keyboard users must receive a visible focus indicator');
assert(css.includes('outline: 2px solid var(--gold-highlight'),
  'focus indicator must use the CHRONUS gold palette with sufficient visual weight');
assert(css.includes('outline-offset: 3px'),
  'focus indicator must remain separated from component borders');
assert(css.includes('prefers-reduced-motion: reduce'),
  'the portal must respect reduced-motion preferences');
assert(css.includes('animation-duration: .01ms !important'),
  'reduced-motion mode must suppress decorative animation');
assert(css.includes('transition-duration: .01ms !important'),
  'reduced-motion mode must suppress decorative transitions');
assert(css.includes('.portal-shell') && css.includes('.auth-gate'),
  'shared focus and motion improvements must cover portal and authentication surfaces');
console.log('CHRONUS v1.7 frontend accessibility foundation: PASS');
