import { ZodError } from 'zod';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { AuthError } from '../../domain/auth-error';

export function logAuthFailure(operation: string, error: unknown) {
  if (error instanceof ZodError) return;
  if (
    error instanceof AuthError &&
    !['session_store_unavailable', 'email_unavailable'].includes(error.code)
  )
    return;
  logUnexpectedError(operation, error);
}
