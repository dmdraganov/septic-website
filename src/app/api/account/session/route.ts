import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { formatPhoneInput } from '@/shared/presentation/lib/phone-input';
import { canShowOfficeLink } from '@/shared/presentation/data/account-sections';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  try {
    const user = await getSessionUser();
    return Response.json(
      user
        ? {
            id: user.id,
            name: user.name,
            phone: formatPhoneInput(user.phone),
            showOfficeLink: canShowOfficeLink(user.role.name),
          }
        : null,
      { headers }
    );
  } catch (error) {
    logUnexpectedError('site.read_session', error);
    return Response.json(null, { headers, status: 503 });
  }
}
