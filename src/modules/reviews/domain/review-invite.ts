export const reviewInviteTokenPattern = /^[A-Za-z0-9_-]{43}$/;

export type ReviewInviteUnavailable = 'invalid' | 'used' | 'expired' | 'error';
