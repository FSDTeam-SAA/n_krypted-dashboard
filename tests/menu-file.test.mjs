import test from 'node:test';
import assert from 'node:assert/strict';
import { menuFileError } from '../lib/menu-file.ts';

const MB = 1024 * 1024;

test('a menu is one PDF up to 10 MB or one image up to 20 MB', () => {
  assert.equal(menuFileError({ type: 'application/pdf', size: 10 * MB }), null);
  assert.match(menuFileError({ type: 'application/pdf', size: 10 * MB + 1 }), /10 MB/);
  assert.equal(menuFileError({ type: 'image/png', size: 20 * MB }), null);
  assert.match(menuFileError({ type: 'image/jpeg', size: 20 * MB + 1 }), /20 MB/);
  assert.match(menuFileError({ type: 'text/plain', size: 1 }), /PDF oder Bild/);
});
