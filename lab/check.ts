import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempDisposableSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { labPreference } from './preferences.ts';

const first = { source: 'demo-1', value: '先给结论' };
const second = { source: 'demo-2', value: '先给复现步骤' };
using temp = mkdtempDisposableSync(join(import.meta.dirname, 'test-'));
const store = labPreference(temp.path);
function checkFreshProcess() {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { labPreference } from './preferences.ts';
    assert.deepEqual(labPreference(process.cwd()).current(), ${JSON.stringify(first)});
  `.replace("'./preferences.ts'", JSON.stringify(new URL('./preferences.ts', import.meta.url).href))],
  { cwd: temp.path, stdio: 'inherit', env: { SystemRoot: process.env.SystemRoot } });
  if (result.error) throw result.error;
  assert.equal(result.status, 0);
}
assert.equal(store.current(), undefined);
store.confirm(first);
checkFreshProcess();
console.log('PASS: 新进程从 Markdown 读取偏好及来源');
store.confirm(second);
store.confirm(first);
assert.deepEqual(store.current(), second);
console.log('PASS: 更正后重放旧消息不覆盖新偏好');
store.forget();
store.confirm(first);
store.confirm(second);
assert.equal(store.current(), undefined);
const file = readFileSync(join(temp.path, 'reply-order.md'), 'utf8');
for (const item of [first, second]) assert.ok(!file.includes(item.value));
console.log('PASS: 遗忘清除测试原文，重放不复活');
