export function assertDocumentText(text: string) {
  if (!text.trim()) throw new Error('Document text is required');
}
