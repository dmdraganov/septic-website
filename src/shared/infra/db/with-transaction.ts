import { db, DbClient } from '@/shared/infra/db/db';

type RepositoryMap = Record<string, object>;

type RepositoryMapFactory<T extends RepositoryMap> = (tx: DbClient) => T;

export class WithTransaction<T extends RepositoryMap, R> {
  constructor(private readonly repositoryMapFactory: RepositoryMapFactory<T>) {}

  execute(callback: (repos: T) => Promise<R>) {
    return db.transaction((tx) => {
      return callback(this.repositoryMapFactory(tx));
    });
  }
}
