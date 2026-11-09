import { roleRepository } from '../infra/repositories/role.repo';

export function getRoleByName(name: string) {
  return roleRepository.findByName(name);
}
