import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const isDatabaseConfigured = Boolean(
  process.env['SQL_HOST'] && process.env['SQL_DB_NAME']
);

function createMockChain(result: unknown = []) {
  const promise = Promise.resolve(result);
  const proxy: Record<PropertyKey, unknown> = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'then') return promise.then.bind(promise);
        if (prop === 'catch') return promise.catch.bind(promise);
        if (prop === 'finally') return promise.finally.bind(promise);
        if (prop === Symbol.toStringTag) return 'Promise';
        return () => proxy;
      },
    }
  );
  return proxy;
}

function createMockDb(): NodePgDatabase<typeof schema> {
  const noOpQuery = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
  };
  const mock = {
    select: () => createMockChain([]),
    selectDistinct: () => createMockChain([]),
    insert: () => createMockChain([]),
    update: () => createMockChain([]),
    delete: () => createMockChain([]),
    execute: async () => ({ rows: [], rowCount: 0 }),
    transaction: async <T>(fn: (tx: NodePgDatabase<typeof schema>) => Promise<T>): Promise<T> =>
      fn(mock as unknown as NodePgDatabase<typeof schema>),
    query: new Proxy({}, { get: () => noOpQuery }),
  };
  return mock as unknown as NodePgDatabase<typeof schema>;
}

export const createPool = () => {
  if (!isDatabaseConfigured) {
    return null;
  }
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

let db: NodePgDatabase<typeof schema>;
if (isDatabaseConfigured) {
  try {
    const pool = createPool();
    db = pool ? drizzle(pool, { schema }) : createMockDb();
  } catch {
    console.warn('[AI Studio] Database not connected — using in-memory mock');
    db = createMockDb();
  }
} else {
  console.warn('[AI Studio] SQL_HOST not configured — using offline mock database');
  db = createMockDb();
}

export { db };
