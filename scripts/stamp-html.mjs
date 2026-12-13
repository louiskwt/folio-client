#!/usr/bin/env node
// `output: "single"` does not emit +html.tsx. Stamp PWA tags onto dist/index.html.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const file = resolve(process.cwd(), 'dist/index.html');
let html = readFileSync(file, 'utf8');
const tags = [
  ['rel="manifest"', '<link rel="manifest" href="/manifest.json"/>'],
  ['apple-touch-icon', '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"/>'],
  ['apple-mobile-web-app-capable', '<meta name="apple-mobile-web-app-capable" content="yes"/>'],
  ['name="mobile-web-app-capable"', '<meta name="mobile-web-app-capable" content="yes"/>'],
  [
    'apple-mobile-web-app-status-bar-style',
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"/>',
  ],
  ['apple-mobile-web-app-title', '<meta name="apple-mobile-web-app-title" content="Folio"/>'],
];
for (const [needle, tag] of tags) {
  if (html.includes(needle)) {
    continue;
  }
  html = html.replace('</head>', `    ${tag}\n  </head>`);
}
writeFileSync(file, html);
