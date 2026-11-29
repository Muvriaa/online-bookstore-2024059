import { CatalogError, invalid } from './errors';
export async function parseBody(request: Request): Promise<Record<string, unknown>> {
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
        throw new CatalogError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Supply an application/json body');
    let body: unknown;
    try {
        body = await request.json();
    }
    catch {
        throw new CatalogError(400, 'INVALID_JSON', 'Malformed JSON');
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body))
        invalid('body', 'Expected a JSON object');
    return body as Record<string, unknown>;
}
export function pathId(value: string, field = 'id'): number {
    if (!/^[0-9]+$/.test(value))
        invalid(field, 'Expected a positive safe integer');
    const n = Number(value);
    if (!Number.isSafeInteger(n) || n < 1)
        invalid(field, 'Expected a positive safe integer');
    return n;
}
export function textField(value: unknown, field: string, max: number, min = 1, trim = true): string {
    if (typeof value !== 'string')
        invalid(field, 'Expected text');
    const s = trim ? value.trim() : value;
    if (s.includes(String.fromCharCode(0)) || Array.from(s).length < min || Array.from(s).length > max)
        invalid(field, 'Invalid text length or NUL character');
    return s;
}
export function whitelist(body: Record<string, unknown>, fields: readonly string[], required: readonly string[] = []): void {
    for (const key of Object.keys(body))
        if (!fields.includes(key))
            invalid(key, 'Unknown or read-only field');
    for (const key of required)
        if (!(key in body))
            invalid(key, 'Required field');
    if (Object.keys(body).length === 0)
        invalid('body', 'Provide at least one mutable field');
}
export function pagination(params: URLSearchParams) {
    for (const key of ['page', 'page_size'])
        if (params.getAll(key).length > 1)
            invalid(key, 'Parameter must occur once');
    const page = pathId(params.get('page') ?? '1', 'page');
    const page_size = pathId(params.get('page_size') ?? '20', 'page_size');
    if (page_size > 100)
        invalid('page_size', 'Maximum page size is 100');
    return { page, page_size, offset: BigInt(page - 1) * BigInt(page_size) };
}
export const bookFields = ['category_id', 'isbn', 'title', 'author', 'description', 'price_cents', 'stock'] as const;
export function bookInput(body: Record<string, unknown>, create: boolean): Record<string, string | number> {
    whitelist(body, bookFields, create ? bookFields.filter(f => f !== 'description') : []);
    const result: Record<string, string | number> = {};
    for (const [key, value] of Object.entries(body)) {
        if (key === 'category_id' || key === 'stock' || key === 'price_cents') {
            const min = key === 'category_id' ? 1 : 0, max = key === 'category_id' ? Number.MAX_SAFE_INTEGER : 2147483647;
            if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max)
                invalid(key, 'Expected an integer in range');
            result[key] = value;
        }
        else if (key === 'isbn') {
            if (typeof value !== 'string' || !/^[0-9]{13}$/.test(value))
                invalid(key, 'Expected exactly 13 ASCII digits');
            result[key] = value;
        }
        else
            result[key] = textField(value, key, key === 'description' ? 2000 : 200, key === 'description' ? 0 : 1, key !== 'description');
    }
    if (create && !('description' in result))
        result.description = '';
    return result;
}
export function searchQuery(params: URLSearchParams): string | undefined {
    if (params.getAll('q').length > 1)
        invalid('q', 'Parameter must occur once');
    return params.has('q') ? textField(params.get('q'), 'q', 100) : undefined;
}
