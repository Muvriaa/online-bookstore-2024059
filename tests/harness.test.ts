import { it, expect } from 'vitest';
import { db, migrate } from './helpers/catalog';
it('loads actual D1 and cleans only its explicitly owned disposable fixture', async () => {
  await migrate(['CREATE TABLE harness_probe (id INTEGER PRIMARY KEY, value TEXT NOT NULL UNIQUE)'], 'probe');
  await db.prepare('INSERT INTO harness_probe VALUES (?,?)').bind(1,'owned').run();
  expect(await db.prepare('SELECT * FROM harness_probe').first()).toEqual({id:1,value:'owned'});
  await expect(db.prepare('INSERT INTO harness_probe VALUES (?,?)').bind(2,'owned').run()).rejects.toThrow();
  await db.prepare('DELETE FROM harness_probe WHERE id=? AND value=?').bind(1,'owned').run();
});
it('retains schema but no owned rows between serial tests', async () => {
  expect(await db.prepare("SELECT name FROM sqlite_schema WHERE name='harness_probe'").first()).toEqual({name:'harness_probe'});
  expect((await db.prepare('SELECT * FROM harness_probe').all()).results).toEqual([]);
});
