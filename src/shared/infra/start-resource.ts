/** Start once and retain rejection for the consumer without unhandled rejections
 * when a conditional region is omitted from the current page. */
export function startResource<T>(value: PromiseLike<T> | T): Promise<T> {
  const promise = Promise.resolve(value);
  void promise.catch(() => undefined);
  return promise;
}
