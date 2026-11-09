import { db, type DbClient } from '@/shared/infra/db/db';
import { rolesTable } from '@/shared/infra/db/schema';
import { type CreateRoleDto, createRoleSchema } from '../models/role';

export class RoleRepository {
  constructor(private readonly db: DbClient) {}

  async create(input: CreateRoleDto) {
    return this.db
      .insert(rolesTable)
      .values(createRoleSchema.parse(input))
      .returning();
  }

  async findAll() {
    return this.db.query.roles.findMany({ orderBy: { name: 'asc' } });
  }

  async findByName(name: string) {
    return this.db.query.roles.findFirst({ where: { name: name.trim() } });
  }
}

export const roleRepository = new RoleRepository(db);
