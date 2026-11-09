import { userRepository } from '../infra/repositories/user.repo';

export function deleteUser(id: number) {
  return userRepository.delete(id);
}
