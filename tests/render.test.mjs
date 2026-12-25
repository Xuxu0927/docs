import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import {parseReadme, defaultColumns} from '../readme.mjs';

const root = new URL('../', import.meta.url);
const read = name => fs.readFileSync(new URL(name, root), 'utf8');

// Supply only browser boundaries; execute the real rendering script and parser.
async function page(catalogs = {}) {
  const node = tag => ({
    tag, children: [], hidden: true, textContent: '', attributes: {},
    append(...values) { this.children.push(...values); },
    replaceChildren() { this.children = []; },
    setAttribute(key, value) { this.attributes[key] = value; },
    addEventListener(key, handler) { this[key] = handler; },
  });
  const ids = Object.fromEntries(['heading', 'language', 'categories', 'error'].map(id => [id, node('div')]));
  const document = {
    documentElement: {}, getElementById: id => ids[id],
    createElement: node, querySelector: () => node('nav'),
  };
  vm.runInNewContext(read('notes.js').replace(/^import .*\r?\n/, ''), {
    parseReadme, defaultColumns, document, encodeURIComponent,
    fetch: async path => ({ok: true, text: async () => catalogs[path] ?? read(path)}),
  });
  await new Promise(resolve => setImmediate(resolve));
  return {ids, document};
}

test('Renders PDF columns and translates categories before the first upload', async () => {
  const {ids, document} = await page();
  const headings = () => ids.categories.children.map(section => section.children[0].textContent);
  const columns = () => ids.categories.children[0].children[1].children[0].children[1].children[0].children.map(th => th.textContent);
  assert.equal(ids.heading.textContent, '学习笔记');
  assert.deepEqual(headings(), ['数学基础', '通信']);
  assert.deepEqual(columns(), ['序号', '主题', '原稿', '中文 PDF', '英文 PDF']);
  ids.language.click();
  assert.equal(ids.heading.textContent, 'Study Notes');
  assert.equal(document.documentElement.lang, 'en');
  assert.deepEqual(headings(), ['Mathematics Fundamentals', 'Communications']);
  assert.deepEqual(columns(), ['No.', 'Topic', 'Original', 'Chinese PDF', 'English PDF']);
  assert.equal(ids.error.hidden, true);
  ids.language.click();
  assert.equal(document.documentElement.lang, 'zh-CN');
  assert.deepEqual(headings(), ['数学基础', '通信']);
});

test('Translates a note with only an original and keeps the download in the third column', async () => {
  const catalog = (category, topic) => [
    '# 笔记', `## ${category}`, '| No. | Topic | Original | Chinese PDF | English PDF |',
    '|---|---|---|---|---|', `| 1 | ${topic} | [PDF](<pdf/通信/信号 原稿.pdf>) | — | — |`,
  ].join('\n');
  const {ids} = await page({
    './README.md': catalog('通信', '信号'),
    './README.en.md': catalog('Communications', 'Signals'),
  });
  ids.language.click();
  const table = ids.categories.children[0].children[1].children[0];
  const cells = table.children[2].children[0].children;
  assert.equal(cells[1].textContent, 'Signals');
  assert.deepEqual(cells.slice(3).map(cell => cell.textContent), ['—', '—']);
  const link = cells[2].children[0];
  assert.equal(link.href, encodeURI('pdf/通信/信号 原稿.pdf'));
  assert.equal(link.download, '信号 原稿.pdf');
});
