import type { FindUserOptions } from '../infra/models/user';
import { userRepository } from '../infra/repositories/user.repo';

export function getUsers(options?: FindUserOptions) {
  return userRepository.findAll(options);
}
