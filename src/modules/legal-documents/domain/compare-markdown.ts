import { Chunk } from '@codemirror/merge';
import { Text } from '@codemirror/state';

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
