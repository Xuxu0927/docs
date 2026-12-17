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
  assert.deepEqual(columns(), ['序号', '主题', '中文 PDF', '英文 PDF']);
  ids.language.click();
  assert.equal(ids.heading.textContent, 'Study Notes');
  assert.equal(document.documentElement.lang, 'en');
  assert.deepEqual(headings(), ['Mathematics Fundamentals', 'Communications']);
  assert.deepEqual(columns(), ['No.', 'Topic', 'Chinese PDF', 'English PDF']);
  assert.equal(ids.error.hidden, true);
  ids.language.click();
  assert.equal(document.documentElement.lang, 'zh-CN');
  assert.deepEqual(headings(), ['数学基础', '通信']);
});

test('Renders an uploaded PDF link and translates its topic on language switch', async () => {
  const catalog = (category, topic) => [
    '# 笔记', `## ${category}`, '| No. | Topic | Chinese PDF | English PDF |',
    '|---|---|---|---|', `| 1 | ${topic} | [PDF](<通信/信号 中文.pdf>) | — |`,
  ].join('\n');
  const {ids} = await page({
    './README.md': catalog('通信', '信号'),
    './README.en.md': catalog('Communications', 'Signals'),
  });
  ids.language.click();
  const table = ids.categories.children[0].children[1].children[0];
  assert.equal(table.children[2].children[0].children[1].textContent, 'Signals');
  const links = [];
  function visit(node) {
    if (node.tag === 'a') links.push(node);
    node.children.forEach(visit);
  }
  visit(ids.categories);
  assert.equal(links.length, 1);
  assert.equal(links[0].href, '%E9%80%9A%E4%BF%A1/%E4%BF%A1%E5%8F%B7%20%E4%B8%AD%E6%96%87.pdf');
  assert.equal(links[0].download, '信号 中文.pdf');
});
