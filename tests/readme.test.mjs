import assert from 'node:assert/strict';
import test from 'node:test';
import {parseReadme, localFile} from '../readme.mjs';

test('Parses custom columns, missing versions, spaced paths and fenced examples', () => {
  const source = '# 自己的网站\n\n## 新分类\n\n| 序号 | 主题 | 中文 MD | 英文 MD | 中文 PDF | 英文 PDF |\n|---|---|---|---|---|---|\n| 7 | 我的主题 | [阅读](新分类/笔记_中文.md) | — | [PDF](<新分类/笔记 中文.pdf>) | — |\n\n## 空分类\n\n```md\n## 不应出现\n```';
  const data = parseReadme(source);
  assert.equal(data.title, '自己的网站');
  assert.deepEqual(data.groups.map(g => g.name), ['新分类', '空分类']);
  assert.deepEqual(data.groups[0].notes, [{
    number: '7', title: '我的主题', files: [
      {label: '阅读', path: '新分类/笔记_中文.md'}, null,
      {label: 'PDF', path: '新分类/笔记 中文.pdf'}, null,
    ],
  }]);
  assert.equal(data.groups[0].columns[2], '中文 MD');
  assert.equal(data.groups[1].notes.length, 0);
  assert.equal(parseReadme('# 空目录').groups.length, 0);
});

test('Rejects external URLs, traversal and invalid file types', () => {
  for (const path of ['https://evil/x.md', 'javascript:x.md', '../x.md', '%2e%2e/x.md', '/x.md', 'a/../x.md', 'x.pdf', '%zz.md']) {
    assert.throws(() => localFile(path, 'md'), path);
  }
  assert.equal(localFile('数学基础/笔记%20中文.md', 'md'), '数学基础/笔记 中文.md');
});
