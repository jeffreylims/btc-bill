import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();
const SCAN_DIRS = ['client/src', 'shared', 'server'];
const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.git',
]);
const BANNED_WORDS = ['风险', '可疑', '谨慎', '安全', '建议打钱'];
const APPROVED_DISCLAIMER =
  '仅陈述链上已发生的事实，不代表风险判断，也不构成投资建议。';

const stripComments = (source: string): string =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

const collectFiles = (dir: string): string[] => {
  if (!fs.existsSync(dir)) {
    return [];
  }
  const entries: fs.Dirent[] = fs.readdirSync(dir, {
    withFileTypes: true,
  });
  const files: string[] = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) {
        files.push(...collectFiles(path.join(dir, entry.name)));
      }
      continue;
    }
    if (!/\.(ts|tsx)$/.test(entry.name)) {
      continue;
    }
    if (/\.(spec|test)\.tsx?$/.test(entry.name)) {
      continue;
    }
    files.push(path.join(dir, entry.name));
  }
  return files;
};

test('面向用户的可见文案不含禁用定性词', () => {
  const files = SCAN_DIRS.flatMap((dir: string) =>
    collectFiles(path.join(ROOT, dir)),
  );
  const offenders: string[] = [];

  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const visibleCopy = stripComments(source)
      .split(APPROVED_DISCLAIMER)
      .join('');
    for (const word of BANNED_WORDS) {
      if (visibleCopy.includes(word)) {
        offenders.push(
          `${path.relative(ROOT, file)} 命中「${word}」`,
        );
      }
    }
  }

  assert.deepEqual(offenders, []);
});
