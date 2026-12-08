'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');

const html = fs.readFileSync('index.html', 'utf8');
const printCss = fs.readFileSync('css/sheet-print-v1.css', 'utf8');

assert.ok(html.includes('href="css/sheet-print-v1.css"'), 'The dedicated print stylesheet must be loaded by the active portal.');
assert.ok(printCss.includes('@media print'), 'PDF rules must only affect print output.');
assert.ok(printCss.includes('#view-sheet .sheet-page[aria-hidden="true"]'), 'Inactive sheet tabs must also be included in the PDF.');
assert.ok(printCss.includes('display: block !important'), 'All three sheet pages must be rendered for printing.');
assert.ok(printCss.includes('break-after: page'), 'Each sheet page must start on its own printed page.');
assert.ok(!printCss.includes('#view-sheet button,'), 'Sheet marker buttons must remain visible in the PDF.');
assert.ok(printCss.includes('.portrait-hint'), 'Portrait placeholder text must not cover the printed portrait.');

console.log('CHRONUS complete sheet PDF print styles: PASS');
