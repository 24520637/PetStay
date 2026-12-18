import { DatabaseSync, backup } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../../', import.meta.url));
export type Row = Record<string, any>;
export type Value = string | number | null;
export const projectFile = (name: string) => resolve(root, name);

export class Store {
  db: DatabaseSync;
  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(resolve(file)), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL');
  }
  one(sql: string, ...values: Value[]): Row | undefined {
    return this.db.prepare(sql).get(...values);
  }
  all(sql: string, ...values: Value[]): Row[] {
    return this.db.prepare(sql).all(...values);
  }
  run(sql: string, ...values: Value[]) {
    return this.db.prepare(sql).run(...values);
  }
  insert(sql: string, ...values: Value[]) {
    return Number(this.run(sql, ...values).lastInsertRowid);
  }
  write<T>(operation: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = operation();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  migrate() {
    this.write(() => {
      this.db.exec('CREATE TABLE IF NOT EXISTS migrations(version INTEGER PRIMARY KEY)');
      if (!this.one('SELECT version FROM migrations WHERE version=1')) {
        this.db.exec(readFileSync(projectFile('db/migrations/001-initial.sql'), 'utf8'));
        this.run('INSERT INTO migrations VALUES(1)');
      }
    });
    if (!this.one('SELECT version FROM migrations WHERE version=2')) {
      this.migrateBookingHistory();
    }
    this.write(() => {
      if (this.one('SELECT version FROM migrations WHERE version=3')) return;
      this.db.exec(readFileSync(projectFile('db/migrations/003-zones.sql'), 'utf8'));
      this.run('INSERT INTO migrations VALUES(3)');
    });
  }
  private migrateBookingHistory() {
    this.db.exec('PRAGMA foreign_keys=OFF');
    try {
      this.write(() => {
        if (this.one('SELECT version FROM migrations WHERE version=2')) return;
        this.db.exec(readFileSync(projectFile('db/migrations/002-booking-history.sql'), 'utf8'));
        if (this.all('PRAGMA foreign_key_check').length) throw new Error('Migration failed foreign key verification');
        this.run('INSERT INTO migrations VALUES(2)');
      });
    } finally {
      this.db.exec('PRAGMA foreign_keys=ON');
    }
  }
  async backup(destination: string) {
    mkdirSync(dirname(resolve(destination)), {recursive:true});
    await backup(this.db, destination);
  }
}

export function databaseFile(demo: boolean) {
  const normal = projectFile(process.env.DB_PATH || '.data/petstay.sqlite');
  const sample = projectFile(process.env.DEMO_DB_PATH || '.data/petstay-demo.sqlite');
  if (normal.toLowerCase() === sample.toLowerCase()) throw new Error('DB_PATH and DEMO_DB_PATH must differ');
  return demo ? sample : normal;
}
