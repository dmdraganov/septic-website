export function assertDocumentText(text: string) {
  if (!text.trim()) throw new Error('Document text is required');
}

export function hasMissingDocumentDetails(text: string) {
  return /\[(?:Укажите [^\]\n]+|Полное наименование оператора|ИНН|Юридический адрес|Email оператора)\](?!\s*\()/iu.test(
    text
  );
}
