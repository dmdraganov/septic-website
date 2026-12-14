import { getRequestUser } from '@/modules/auth/presentation/http-session';
import { isSessionStoreUnavailable } from '@/modules/auth/domain/auth-error';
import { sessionUnavailableResponse } from '@/modules/auth/presentation/session-failure';
import { userRepository } from '@/modules/users/infra/repositories/user.repo';
import { avatarMaxBytes } from '@/shared/domain/media/image';
import { encodeImage } from '@/shared/infra/media/encode-image';
import {
  removeUnreferencedMedia,
  storeBoundImage,
} from '@/shared/infra/media/media-bindings';
import {
  isUploadOriginAllowed,
  readImageForm,
  requireImageFile,
  uploadErrorResponse,
} from '@/shared/presentation/media/upload-request';
import type { NextRequest } from 'next/server';

export const runtime = 'nodejs';

export async function PUT(request: NextRequest) {
  const unauthenticated = () =>
    Response.json(
      { error: 'Войдите в аккаунт, чтобы загрузить фото.' },
      { status: 401 }
    );

  try {
    const user = await getRequestUser(request);
    if (!user) return unauthenticated();
    if (!isUploadOriginAllowed(request))
      return Response.json(
        { error: 'Загрузка с этого сайта недоступна.' },
        { status: 403 }
      );

    const form = await readImageForm(request, avatarMaxBytes);
    const bytes = await encodeImage(requireImageFile(form), 'avatar');
    const saved = await storeBoundImage(
      'avatars',
      bytes,
      async (avatarPath) => {
        const previous = await userRepository.replaceAvatar(
          user.id,
          user.authVersion,
          avatarPath
        );
        return previous && { avatarPath, previousPath: previous.avatarPath };
      }
    );

    if (!saved) return unauthenticated();
    if (saved.previousPath)
      await removeUnreferencedMedia('avatars', saved.previousPath);
    return Response.json({ avatarPath: saved.avatarPath });
  } catch (error) {
    if (isSessionStoreUnavailable(error))
      return sessionUnavailableResponse('account.upload_avatar', error);
    return uploadErrorResponse(
      error,
      'Не удалось сохранить фото. Попробуйте ещё раз.'
    );
  }
}
