export class CatalogError extends Error {
    constructor(public status: number, public code: string, message: string, public field?: string) { super(message); }
}
export function invalid(field: string, message = 'Invalid value'): never { throw new CatalogError(400, 'VALIDATION_ERROR', message, field); }
export function errorResponse(error: unknown): Response {
    const e = error instanceof CatalogError ? error : new CatalogError(500, 'INTERNAL_ERROR', 'The catalog service could not complete the request');
    return Response.json({ error: { code: e.code, message: e.message, ...(e.field ? { field: e.field } : {}) } }, { status: e.status });
}
