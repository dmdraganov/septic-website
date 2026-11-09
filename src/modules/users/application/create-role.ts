import type { CreateRoleDto } from '../infra/models/role';
import { roleRepository } from '../infra/repositories/role.repo';

export function createRole(input: CreateRoleDto) {
  return roleRepository.create(input);
}
