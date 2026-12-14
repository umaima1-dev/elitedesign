import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extract } from './scraper.mjs';
test('extract', () => {
  const d = extract(readFileSync(new URL('../fixtures/sample.html', import.meta.url), 'utf8'), 'https://example.com/');
  assert.equal(d.title, 'Villa in Dubai Marina');
  assert.equal(d.jsonld[0].offers.price, '2500000');
  assert.equal(d.og.title, 'Villa OG');
  assert.deepEqual(d.listing_links.map((l) => l.url), ['https://example.com/property/for-sale/villa-1', 'https://example.com/properties/apt-2']);
  assert.ok(d.prices.some((p) => p.includes('2,500,000')));
});
