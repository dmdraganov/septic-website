import { Chunk } from '@codemirror/merge';
import { Text } from '@codemirror/state';

// Keep Markdown tokens (especially link destinations) intact in reading mode.
export function readingChange(removed: string | null, added: string | null) {
  const before = removed?.split(/(\s+)/) ?? [];
  const after = added?.split(/(\s+)/) ?? [];
  const limit = Math.min(before.length, after.length);
  let start = 0;
  let end = 0;
  while (start < limit && before[start] === after[start]) start++;
  while (end < limit - start && before.at(-1 - end) === after.at(-1 - end))
    end++;
  // Don't detach a heading, list marker, or the start of a formatted span.
  const prefix = before.slice(0, start).join('');
  const suffix = before.slice(before.length - end).join('');
  if (
    /[[\]*_`~<>]|(?:^|\n)\s*(?:#+|[-+]|\d+\.)\s*$/.test(prefix) ||
    /[[\]*_`~<>]/.test(suffix) ||
    (!before
      .slice(start, before.length - end)
      .join('')
      .trim() &&
      !after
        .slice(start, after.length - end)
        .join('')
        .trim())
  ) {
    return { prefix: '', suffix: '', removed, added };
  }
  return {
    prefix,
    suffix,
    removed:
      removed === null
        ? null
        : before.slice(start, before.length - end).join('') || null,
    added:
      added === null
        ? null
        : after.slice(start, after.length - end).join('') || null,
  };
}

export function compareMarkdown(before: string, after: string) {
  const previous = Text.of(before.split(/\r?\n/));
  const next = Text.of(after.split(/\r?\n/));

  return Chunk.build(previous, next, { scanLimit: 5000, timeout: 150 }).map(
    (chunk) => ({
      beforeLine: previous.lineAt(Math.min(chunk.fromA, previous.length))
        .number,
      afterLine: next.lineAt(Math.min(chunk.fromB, next.length)).number,
      removed:
        chunk.fromA === chunk.toA
          ? null
          : previous.sliceString(chunk.fromA, chunk.endA),
      added:
        chunk.fromB === chunk.toB
          ? null
          : next.sliceString(chunk.fromB, chunk.endB),
      precise: chunk.precise,
    })
  );
}
