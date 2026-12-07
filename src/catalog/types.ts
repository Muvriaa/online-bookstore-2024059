// Stored fields follow specs/001-catalog-search/data-model.md.
export interface Category {
    id: number;
    name: string;
}
export interface Book {
    id: number;
    category_id: number;
    isbn: string;
    title: string;
    author: string;
    description: string;
    price_cents: number;
    stock: number;
}
export interface JoinedBook extends Book {
    category_name: string;
}
export interface Statement {
    bind(...values: unknown[]): Statement;
    first<T = Record<string, unknown>>(): Promise<T | null>;
    all<T = Record<string, unknown>>(): Promise<{
        results: T[];
    }>;
    run(): Promise<unknown>;
}
export interface Database {
    prepare(sql: string): Statement;
    batch(statements: Statement[]): Promise<unknown[]>;
}
export interface Env {
    DB: Database;
    WRITES_ENABLED?: string;
}
