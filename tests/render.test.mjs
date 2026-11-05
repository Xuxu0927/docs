import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import {parseReadme, defaultColumns} from '../readme.mjs';

const root = new URL('../', import.meta.url);
const read = name => fs.readFileSync(new URL(name, root), 'utf8');

// Supply only browser boundaries; execute the real rendering script and parser.
async function page() {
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
    fetch: async path => ({ok: true, text: async () => read(path)}),
  });
  await new Promise(resolve => setImmediate(resolve));
  return {ids, document};
}

test('Renders the catalog and translates categories and topics on language switch', async () => {
  const {ids, document} = await page();
  const headings = () => ids.categories.children.map(section => section.children[0].textContent);
  const topics = () => ids.categories.children.map(section =>
    section.children[1].children[0].children[2].children[0].children[1].textContent);
  assert.equal(ids.heading.textContent, '学习笔记');
  assert.deepEqual(headings(), ['数学基础', '通信']);
  assert.deepEqual(topics(), ['Markdown 入门', '在 GitHub 更新笔记']);
  ids.language.click();
  assert.equal(ids.heading.textContent, 'Study Notes');
  assert.equal(document.documentElement.lang, 'en');
  assert.deepEqual(headings(), ['Mathematics Fundamentals', 'Communications']);
  assert.deepEqual(topics(), ['Markdown Basics', 'Updating Notes on GitHub']);
  assert.equal(ids.error.hidden, true);
  ids.language.click();
  assert.equal(document.documentElement.lang, 'zh-CN');
  assert.deepEqual(headings(), ['数学基础', '通信']);
});

test('Rendered download links resolve to files and retain their filenames', async () => {
  const {ids} = await page();
  const links = [];
  function visit(node) {
    if (node.tag === 'a') links.push(node);
    node.children.forEach(visit);
  }
  visit(ids.categories);
  assert.equal(links.length, 4);
  for (const link of links) {
    assert(fs.existsSync(new URL(link.href, root)), link.href);
    assert.equal(link.download, decodeURIComponent(link.href).split('/').pop());
  }
});
