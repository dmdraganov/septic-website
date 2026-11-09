// Return the smallest line range that contains every change.
export function compareMarkdown(before: string, after: string) {
  const previous = before.split(/\r?\n/);
  const next = after.split(/\r?\n/);
  let start = 0;
  let previousEnd = previous.length;
  let nextEnd = next.length;

  while (
    start < previousEnd &&
    start < nextEnd &&
    previous[start] === next[start]
  ) {
    start++;
  }

  if (start === previousEnd && start === nextEnd) return null;

  while (
    previousEnd > start &&
    nextEnd > start &&
    previous[previousEnd - 1] === next[nextEnd - 1]
  ) {
    previousEnd--;
    nextEnd--;
  }

  return {
    startLine: start + 1,
    removed: previous.slice(start, previousEnd),
    added: next.slice(start, nextEnd),
  };
}
