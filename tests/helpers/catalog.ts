import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';

// Tests own only the plugin's disposable database, never CLI persisted state.
export const db = env.DB;
export async function migrate(queries: string[], name = '0001_catalog.sql') {
  await applyD1Migrations(db, [{ name, queries }]);
}
// Only IDs explicitly registered by a test are eligible for cleanup. Never reset
// tables/sequences or touch CLI seed state. Call serially, books before categories.
export function ownedFixtures() {
  const books = new Set<number>();
  const categories = new Set<number>();
  return {
    books, categories,
    async cleanup() {
      for (const id of books) await db.prepare('DELETE FROM books WHERE id=?').bind(id).run();
      for (const id of categories) await db.prepare('DELETE FROM categories WHERE id=?').bind(id).run();
      books.clear(); categories.clear();
    },
  };
}
export async function snapshot() {
  const categories = await db.prepare('SELECT * FROM categories ORDER BY id').all();
  const books = await db.prepare('SELECT * FROM books ORDER BY id').all();
  const sequences = await db.prepare("SELECT name,seq FROM sqlite_sequence WHERE name IN ('books','categories') ORDER BY name").all();
  return { categories: categories.results, books: books.results, sequences: sequences.results };
}
