import assert from 'node:assert/strict';
import test from 'node:test';
import {parseReadme, localFile} from '../readme.mjs';

test('Existing four-column catalogs leave the original blank without shifting languages', () => {
  const source = '# 自己的网站\n\n## 新分类\n\n| 序号 | 主题 | 中文版 | 英文版 |\n|---|---|---|---|\n| 7 | 我的主题 | [PDF](<新分类/笔记 中文.pdf>) | — |\n\n## 空分类\n\n```text\n## 不应出现\n```';
  const data = parseReadme(source);
  assert.equal(data.title, '自己的网站');
  assert.deepEqual(data.groups.map(g => g.name), ['新分类', '空分类']);
  assert.deepEqual(data.groups[0].notes, [{
    number: '7', title: '我的主题', files: [null, {label: 'PDF', path: '新分类/笔记 中文.pdf'}, null],
  }]);
  assert.deepEqual(data.groups[0].columns, ['序号', '主题', '原稿', '中文版', '英文版']);
  assert.equal(data.groups[1].notes.length, 0);
  assert.equal(parseReadme('# 空目录').groups.length, 0);
});

test('Keeps original, Chinese and English PDF slots distinct, even for partial uploads', () => {
  const header = '## 数学基础\n| 序号 | 主题 | 原稿 | 中文 PDF | 英文 PDF |\n|---|---|---|---|---|\n';
  const source = header + [
    '| 1 | 矩阵 | [PDF](<pdf/数学基础/矩阵 原稿.pdf>) | — | — |',
    '| 2 | 向量 | — | [PDF](pdf/数学基础/向量_中文.pdf) | [PDF](pdf/数学基础/向量_英文.pdf) |',
  ].join('\n');
  const notes = parseReadme(source).groups[0].notes;
  assert.deepEqual(notes.map(note => note.files.map(file => file && file.path)), [
    ['pdf/数学基础/矩阵 原稿.pdf', null, null],
    [null, 'pdf/数学基础/向量_中文.pdf', 'pdf/数学基础/向量_英文.pdf'],
  ]);
  assert.throws(() => parseReadme(header + '| 1 | 矩阵 | [PDF](笔记.md) | — | — |'), /PDF/);
  assert.throws(() => parseReadme(header + '| 1 | 矩阵 | — | — |'), /五列/);
});

test('Only accepts repository-relative PDF links', () => {
  for (const path of ['https://example.com/x.pdf', 'javascript:x.pdf', '../x.pdf', '%2e%2e/x.pdf', '/x.pdf', 'a/../x.pdf', 'x.md', '%zz.pdf']) {
    assert.throws(() => localFile(path), path);
  }
  assert.equal(localFile('数学基础/笔记%20中文.pdf'), '数学基础/笔记 中文.pdf');
  assert.throws(() => parseReadme('## 分类\n| 序号 | 主题 | 中文 PDF | 英文 PDF |\n|---|---|---|---|\n| 1 | 笔记 | [PDF](笔记.md) | — |'));
});
