import { ReviewInvitationUnavailable } from '../components/ReviewInvitationUnavailable';
import { ReviewForm } from './ReviewForm';

export function ReviewInvitation({ token }: { token: string }) {
  return token === 'demo' ? (
    <ReviewForm />
  ) : (
    <ReviewInvitationUnavailable token={token} />
  );
}
