import { userRepository } from '../infra/repositories/user.repo';

export function getUserByEmail(email: string) {
  return userRepository.findByEmail(email);
}
