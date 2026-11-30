const assert = require('node:assert/strict');
const fs = require('node:fs');
const home = fs.readFileSync('js/modules/home_v132.js','utf8');
const css = fs.readFileSync('css/supernatural-line-cards-v144.css','utf8');
const expected = ['vampire','werewolf','mage','changeling','promethean','geist','mummy','demon','other'];
assert.match(home, /SUPERNATURAL_STYLE_HREF = 'css\/supernatural-line-cards-v144\.css(?:\?v=\d+)?'/,'home must register the new stylesheet, allowing explicit cache versioning');
assert(home.includes('v144-natures-title'),'home must render the supernatural nature section');
assert.equal((home.match(/<section class=\"v144-natures\"/g)||[]).length,1,'home must render exactly one supernatural nature section');
for (const nature of expected) {
  assert(home.includes('data-nature="'+nature+'"'),`missing nature card: ${nature}`);
  assert(css.includes('[data-nature="'+nature+'"]'),`missing visual theme: ${nature}`);
}
assert(home.includes('v144-nature-footnote'),'the open-ended nature catalog must be explained');
assert(home.includes('href="#/npcs"'),'nature cards must lead to NPC dossiers');
assert(css.includes('@media (max-width: 560px)'),'mobile layout must be defined');
assert(css.includes('prefers-reduced-motion: reduce'),'reduced-motion preference must be respected');
assert(css.includes('#view-home'),'new styles must be scoped to the home view');
console.log('v1.4.4 World of Darkness-inspired editorial cards: PASS');

assert(home.includes('data-v144-discovery'),'home must expose the interactive affinity discovery');
assert(home.includes('function bindNatureDiscovery(home)'),'the discovery must have a delegated event handler');
assert(home.includes("aria-pressed=\"false\""),'discovery choices must expose accessible pressed state');
assert(home.includes('aria-live=\"polite\"'),'discovery result must be announced to assistive technology');
for (const nature of expected) {
  assert(home.includes('data-nature-choice=\"'+nature+'\"'),`missing discovery choice: ${nature}`);
}
assert(css.includes('.v144-discovery-options button[aria-pressed=\"true\"]'),'selected discovery state must be styled');

assert(home.includes('description.textContent = nature.description'),'discovery content must be rendered as text, not injected HTML');
assert(home.includes('button.setAttribute(\'aria-pressed\', String(button === choice))'),'discovery must update accessible selection state');
