import type { CreateUserDto } from '../infra/models/user';
import { userRepository } from '../infra/repositories/user.repo';

export function createUser(input: CreateUserDto) {
  return userRepository.create(input);
}
