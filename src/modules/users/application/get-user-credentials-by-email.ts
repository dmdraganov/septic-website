import { userRepository } from '../infra/repositories/user.repo';

export function getUserCredentialsByEmail(email: string) {
  return userRepository.findCredentialsByEmail(email);
}
