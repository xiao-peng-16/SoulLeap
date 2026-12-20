import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

// Single-writer lab format: JSON is a subset of YAML front matter.
type Revision = { source: string; value: string };
type RecordState = { version: 1; removed: string[]; history: Revision[] };

export function labPreference(directory: string) {
  const path = join(directory, 'reply-order.md');
  function load(): RecordState {
    let text: string;
    try { text = readFileSync(path, 'utf8'); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { version: 1, removed: [], history: [] };
      throw error;
    }
    const [start, metadata, end] = text.split(/\r?\n/, 3);
    const state = JSON.parse(metadata);
    if (start !== '---' || end !== '---' || state?.version !== 1 ||
        !Array.isArray(state.removed) || !state.removed.every((id: unknown) => typeof id === 'string') ||
        !Array.isArray(state.history) || !state.history.every((r: Revision) =>
          typeof r?.source === 'string' && typeof r.value === 'string')) {
      throw new Error('Invalid lab archive');
    }
    return state;
  }
  function save(state: RecordState) {
    const temp = `${path}.${randomUUID()}.tmp`;
    const current = state.history.at(-1)?.value ?? '（无）';
    writeFileSync(temp, `---\n${JSON.stringify(state)}\n---\n# 回复顺序\n\n${current}\n`, { flag: 'wx', flush: true });
    renameSync(temp, path);
  }
  return {
    current: () => load().history.at(-1),
    confirm(revision: Revision) {
      const state = load();
      if (state.removed.includes(revision.source) || state.history.some(r => r.source === revision.source)) return;
      state.history.push(revision);
      save(state);
    },
    forget() {
      const state = load();
      state.removed.push(...state.history.map(r => r.source));
      state.history = [];
      save(state);
    },
  };
}
