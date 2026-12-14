// The database the access rule tests run against.
//
// Without DATABASE_URL: an embedded Postgres (PGlite) with stand ins for what Supabase
// provides (stubs.sql), then every migration in order. Fast, and needs nothing running.
//
// With DATABASE_URL: a real Supabase database, such as the local stack or staging, that
// already has the migrations. Everything runs inside one transaction that is rolled back
// at the end, so the tests leave nothing behind. If the run stops early, Postgres rolls
// the transaction back when the connection closes.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** True when the tests run against a real database. */
export const live = Boolean(process.env.DATABASE_URL);

export async function openDb() {
  return live ? openLive(process.env.DATABASE_URL) : openEmbedded();
}

async function openEmbedded() {
  const { PGlite } = await import('@electric-sql/pglite');
  const { pg_trgm } = await import('@electric-sql/pglite/contrib/pg_trgm');
  const db = new PGlite({ extensions: { pg_trgm } });
  const dir = path.join(HERE, '..', 'migrations');
  await db.exec(fs.readFileSync(path.join(HERE, 'stubs.sql'), 'utf8'));
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    await db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
  }
  return {
    where: 'the embedded database, after every migration',
    exec: sql => db.exec(sql),
    query: (sql, params) => db.query(sql, params),
    close: () => db.close(),
  };
}

async function openLive(url) {
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: url, application_name: 'lightstack access rule tests' });
  await client.connect();
  await client.query('begin');
  // A failed statement aborts the whole transaction, and many checks expect a failure,
  // so each statement gets its own savepoint.
  let n = 0;
  const run = async (sql, params) => {
    const savepoint = `check_${++n}`;
    await client.query(`savepoint ${savepoint}`);
    try {
      const result = await client.query(sql, params);
      await client.query(`release savepoint ${savepoint}`);
      return result;
    } catch (e) {
      await client.query(`rollback to savepoint ${savepoint}`);
      throw e;
    }
  };
  return {
    where: 'the database in DATABASE_URL, inside a transaction that is rolled back',
    exec: sql => run(sql),
    query: (sql, params) => run(sql, params),
    close: async () => {
      await client.query('rollback');
      await client.end();
    },
  };
}
