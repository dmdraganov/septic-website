export async function readRequestBody(request: Request, limit: number) {
  if (Number(request.headers.get('content-length')) > limit)
    return { kind: 'too-large' } as const;
  if (!request.body || request.bodyUsed || request.body.locked)
    return { kind: 'invalid' } as const;

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        void reader.cancel().catch(() => undefined);
        return { kind: 'too-large' } as const;
      }
      chunks.push(value);
    }
    return { kind: 'read', bytes: Buffer.concat(chunks) } as const;
  } catch {
    return { kind: 'invalid' } as const;
  } finally {
    reader.releaseLock();
  }
}
