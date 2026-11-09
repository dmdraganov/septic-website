import type { UpdateUserDto } from '../infra/models/user';
import { userRepository } from '../infra/repositories/user.repo';

export function updateUser(id: number, input: UpdateUserDto) {
  return userRepository.update(id, input);
}
