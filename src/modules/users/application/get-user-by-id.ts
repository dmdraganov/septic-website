import { userRepository } from '../infra/repositories/user.repo';

export function getUserById(id: number) {
  return userRepository.findById(id);
}
