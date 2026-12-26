import pg from 'pg';

export async function prepareDatabase(runNpm, loadDemo) {
  const client = new pg.Client({
    connectionString: process.env.DB_URL,
    connectionTimeoutMillis: 5000,
  });
  await client.connect().catch(() => {
    throw new Error(
      'Cannot connect to local PostgreSQL. Verify the .env credentials match the existing local database.'
    );
  });
  try {
    // Keep competing dev starts from racing the migrations or the fixture seed.
    await client.query(
      "select pg_advisory_lock(hashtext('septic-dev-bootstrap'))"
    );
    await runNpm(['run', 'db:migrate']);

    await client.query('create schema if not exists septic_dev');
    await client.query(`
      create table if not exists septic_dev.bootstrap (
        step text primary key
      )
    `);
    const { rowCount } = await client.query(
      "select 1 from septic_dev.bootstrap where step = 'sample-fixtures'"
    );
    if (rowCount === 0) {
      await runNpm([
        'run',
        'db:seed',
        '--',
        'roles',
        'request-topics',
        'reviews',
      ]);
      // Only record success after the seed commits. The seed can safely retry
      // if startup stops between that commit and recording completion.
      await client.query(
        "insert into septic_dev.bootstrap values ('sample-fixtures')"
      );
    }
    if (loadDemo) await runNpm(['run', 'db:seed:demo']);
  } finally {
    await client.end();
  }
}
