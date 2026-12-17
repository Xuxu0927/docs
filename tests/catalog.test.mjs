import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {parseReadme} from '../readme.mjs';

const root = new URL('../', import.meta.url);
const read = name => fs.readFileSync(new URL(name, root), 'utf8');

for (const name of ['README.md', 'README.en.md']) {
  test(`${name}: every download points to an existing file`, () => {
    const catalog = parseReadme(read(name));
    assert(catalog.groups.length, 'Catalog must contain categories');
    const missing = [];
    for (const group of catalog.groups) {
      for (const note of group.notes) {
        for (const file of note.files.filter(Boolean)) {
          assert.match(file.path, /\.pdf$/i);
          if (!fs.existsSync(new URL(file.path.split('/').map(encodeURIComponent).join('/'), root))) {
            missing.push(file.path);
          }
        }
      }
    }
    assert.deepEqual(missing, [], `Missing downloads: ${missing.join(', ')}`);
  });
}

test('Every English entry matches exactly one Chinese entry by file path', () => {
  const chinese = parseReadme(read('README.md'));
  const english = parseReadme(read('README.en.md'));
  for (const group of chinese.groups) {
    for (const note of group.notes) {
      const paths = note.files.filter(Boolean).map(file => file.path);
      const matches = english.groups.flatMap(g => g.notes).filter(n =>
        n.files.some(file => file && paths.includes(file.path)));
      assert.equal(matches.length, 1, note.title);
      assert.deepEqual(matches[0].files.map(f => f?.path), note.files.map(f => f?.path));
    }
  }
  assert.equal(english.groups.flatMap(g => g.notes).length, chinese.groups.flatMap(g => g.notes).length);
});

test('README navigation and editing guide links resolve', () => {
  for (const name of ['README.md', 'README.en.md']) {
    for (const match of read(name).split('\n').filter(line => !line.trimStart().startsWith('|')).join('\n').matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      if (/^https?:/.test(match[1])) continue;
      assert(fs.existsSync(new URL(match[1], root)), `${name}: ${match[1]}`);
    }
  }
});
