import { db, type DbClient } from '@/shared/infra/db/db';

type RepositoryMap = Record<string, object>;

type RepositoryMapFactory<T extends RepositoryMap> = (tx: DbClient) => T;

export class WithTransaction<T extends RepositoryMap> {
  constructor(private readonly repositoryMapFactory: RepositoryMapFactory<T>) {}

  execute<R>(callback: (repos: T) => Promise<R>) {
    return db.transaction((tx) => {
      return callback(this.repositoryMapFactory(tx));
    });
  }
}
