import { getCurrentConsentDocument } from '@/modules/legal-documents/application/read-legal-documents';

export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const document = await getCurrentConsentDocument();
    if (document) {
      return Response.json({ id: document.id }, { headers });
    }
  } catch (error) {
    console.error('Consent document lookup failed', {
      name: error instanceof Error ? error.name : 'UnknownError',
    });
  }
  return Response.json(
    { error: 'Согласие временно недоступно.' },
    { status: 503, headers }
  );
}
