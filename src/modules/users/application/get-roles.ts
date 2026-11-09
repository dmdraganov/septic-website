import { roleRepository } from '../infra/repositories/role.repo';

export function getRoles() {
  return roleRepository.findAll();
}
