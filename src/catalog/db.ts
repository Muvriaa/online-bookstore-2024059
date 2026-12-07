import type { Database } from './types';
import { CatalogError } from './errors';
import { bookFields } from './validation';
export class CatalogStore {
    constructor(private db: Database) { }
    async books(p: {
        page: number;
        page_size: number;
        offset: bigint;
    }, q?: string) {
        const filter = q === undefined ? '' : ' WHERE instr(lower(b.title),lower(?))>0 OR instr(lower(b.author),lower(?))>0';
        const values = q === undefined ? [] : [q, q];
        const count = await this.db.prepare('SELECT count(*) AS total FROM books b' + filter).bind(...values).first<{
            total: number;
        }>();
        if (!count)
            throw new Error('Missing count');
        const items = p.offset >= BigInt(count.total) ? [] : (await this.db.prepare('SELECT b.*,c.name AS category_name FROM books b JOIN categories c ON c.id=b.category_id' + filter + ' ORDER BY b.id LIMIT ? OFFSET ?').bind(...values, p.page_size, Number(p.offset)).all()).results;
        return { items, page: p.page, page_size: p.page_size, total: count.total };
    }
    async searchBooks(q: string, mode: "like" | "fts") {
        if (mode === "fts") {
            const books = (await this.db.prepare(`
                SELECT b.*, c.name AS category_name
                FROM books_fts
                JOIN books b ON b.id = books_fts.rowid
                JOIN categories c ON c.id = b.category_id
                WHERE books_fts MATCH ?
                ORDER BY b.id
                LIMIT 10
            `).bind(q).all()).results;
            return { books };
        }

        const books = (await this.db.prepare(`
            SELECT b.*, c.name AS category_name
            FROM books b
            JOIN categories c ON c.id = b.category_id
            WHERE instr(lower(b.title), lower(?)) > 0
               OR instr(lower(b.author), lower(?)) > 0
            ORDER BY b.id
            LIMIT 10
        `).bind(q, q).all()).results;

        return { books };
    }

    async book(id: number) {
        const row = await this.db.prepare('SELECT b.*,c.name AS category_name FROM books b JOIN categories c ON c.id=b.category_id WHERE b.id=?').bind(id).first();
        if (!row) throw new CatalogError(404, 'NOT_FOUND', 'Book not found');
        return row;
    }
    async writeBook(values: Record<string, string | number>, id?: number) {
        const keys = Object.keys(values);
        if (keys.length === 0 || keys.some(key => !bookFields.includes(key as typeof bookFields[number])))
            throw new Error('Invalid internal update columns');
        try {
            const sql = id === undefined ? 'INSERT INTO books (' + keys.join(',') + ') VALUES (' + keys.map(() => '?').join(',') + ') RETURNING id' : 'UPDATE books SET ' + keys.map(k => k + '=?').join(',') + ' WHERE id=? RETURNING id';
            const row = await this.db.prepare(sql).bind(...Object.values(values), ...(id === undefined ? [] : [id])).first<{
                id: number;
            }>();
            if (!row)
                throw new CatalogError(404, 'NOT_FOUND', 'Book not found');
            return await this.book(row.id);
        }
        catch (e) {
            if (e instanceof Error) {
                if (e.message.includes('UNIQUE constraint failed: books.isbn'))
                    throw new CatalogError(409, 'DUPLICATE_ISBN', 'ISBN already exists');
                if (e.message.includes('FOREIGN KEY constraint failed'))
                    throw new CatalogError(409, 'CATEGORY_NOT_FOUND', 'Category does not exist');
            }
            throw e;
        }
    }
    async deleteBook(id: number) {
        const row = await this.db.prepare('DELETE FROM books WHERE id=? RETURNING id').bind(id).first();
        if (!row) throw new CatalogError(404, 'NOT_FOUND', 'Book not found');
    }
    async category(id: number) {
        const row = await this.db.prepare('SELECT * FROM categories WHERE id=?').bind(id).first();
        if (!row) throw new CatalogError(404, 'NOT_FOUND', 'Category not found');
        return row;
    }
    async categories(p: {
        page: number;
        page_size: number;
        offset: bigint;
    }) {
        const count = await this.db.prepare('SELECT count(*) AS total FROM categories').first<{
            total: number;
        }>();
        if (!count)
            throw new Error('Missing count');
        const items = p.offset >= BigInt(count.total) ? [] : (await this.db.prepare('SELECT * FROM categories ORDER BY id LIMIT ? OFFSET ?').bind(p.page_size, Number(p.offset)).all()).results;
        return { items, page: p.page, page_size: p.page_size, total: count.total };
    }
    async createCategory(name: string) { return this.db.prepare('INSERT INTO categories(name) VALUES (?) RETURNING *').bind(name).first(); }
    async updateCategory(id: number, name: string) {
        const row = await this.db.prepare('UPDATE categories SET name=? WHERE id=? RETURNING *').bind(name, id).first();
        if (!row) throw new CatalogError(404, 'NOT_FOUND', 'Category not found');
        return row;
    }
    async deleteCategory(id: number) {
        try {
            const row = await this.db.prepare('DELETE FROM categories WHERE id=? RETURNING id').bind(id).first();
            if (!row)
                throw new CatalogError(404, 'NOT_FOUND', 'Category not found');
        }
        catch (e) {
            if (e instanceof Error && e.message.includes('FOREIGN KEY constraint failed'))
                throw new CatalogError(409, 'CATEGORY_IN_USE', 'Category is referenced by a book');
            throw e;
        }
    }
}
