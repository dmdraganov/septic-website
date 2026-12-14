export async function readRequestBody(
  request: Request,
  limit: number,
  signal?: AbortSignal
) {
  if (Number(request.headers.get('content-length')) > limit)
    return { kind: 'too-large' } as const;
  if (!request.body || request.bodyUsed || request.body.locked)
    return { kind: 'invalid' } as const;

  const reader = request.body.getReader();
  const cancel = () => void reader.cancel().catch(() => undefined);
  signal?.addEventListener('abort', cancel, { once: true });
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    if (signal?.aborted) cancel();
    for (;;) {
      const { value, done } = await reader.read();
      if (signal?.aborted) return { kind: 'invalid' } as const;
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        cancel();
        return { kind: 'too-large' } as const;
      }
      chunks.push(value);
    }
    return { kind: 'read', bytes: Buffer.concat(chunks) } as const;
  } catch {
    return { kind: 'invalid' } as const;
  } finally {
    signal?.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
}
