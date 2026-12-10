import type { DbClient } from '@/shared/infra/db/db';

export class RoleRepository {
  constructor(private readonly db: DbClient) {}

  async findByName(name: string) {
    return this.db.query.roles.findFirst({ where: { name: name.trim() } });
  }
}
