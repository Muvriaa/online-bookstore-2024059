import { beforeAll, expect, it } from 'vitest';
import schema from '../migrations/0001_catalog.sql?raw';
import { db, migrate, snapshot, ownedFixtures } from './helpers/catalog';
const own = ownedFixtures();
beforeAll(async () => { await migrate(schema.split('-- statement-break')); });
const valid = {category_id:1,isbn:'9780000000090',title:'Title',author:'Author',description:'',price_cents:0,stock:0};
async function insertBook(values: Record<string,unknown>) {
  const keys=Object.keys(values);
  return db.prepare('INSERT INTO books ('+keys.join(',')+') VALUES ('+keys.map(()=>'?').join(',')+') RETURNING *').bind(...Object.values(values)).first();
}
it('enforces stored constraints on inserts and updates with unchanged full snapshots', async () => {
  const cat:any=await db.prepare("INSERT INTO categories(name) VALUES ('Owned foundation') RETURNING *").first(); own.categories.add(cat.id);
  valid.category_id=cat.id;
  const book:any=await insertBook(valid); own.books.add(book.id);
  const invalid:Record<string,unknown[]>={category_id:[null,0,-1,1.5,9007199254740992,999999],isbn:[null,'','123456789012','１２３４５６７８９０１２３','a'.repeat(13),'123456789012'+String.fromCharCode(0)],title:[null,'',' x','x ','x'.repeat(201),'x'+String.fromCharCode(0)],author:[null,'',' x','x'.repeat(201),'x'+String.fromCharCode(0)],description:[null,'x'.repeat(2001),'x'+String.fromCharCode(0)],price_cents:[null,-1,2147483648,1.5,'bad'],stock:[null,-1,2147483648,1.5,'bad']};
  for(const [field,values] of Object.entries(invalid)) for(const value of values) {
    const before=await snapshot();
    await expect(insertBook({...valid,isbn:'9780000000091',[field]:value})).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
    await expect(db.prepare('UPDATE books SET title=?, '+field+'=? WHERE id=?').bind('Must not persist',value,book.id).run()).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
  }
  for(const name of [null,'',' x','x'.repeat(101),'x'+String.fromCharCode(0)]) {
    const before=await snapshot();
    await expect(db.prepare('INSERT INTO categories(name) VALUES (?)').bind(name).run()).rejects.toThrow();
    await expect(db.prepare('UPDATE categories SET name=? WHERE id=?').bind(name,cat.id).run()).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
  }
  for(const sql of ["INSERT INTO categories(id,name) VALUES ("+cat.id+",'duplicate')",'UPDATE categories SET id=101 WHERE id='+cat.id,'UPDATE books SET id=101 WHERE id='+book.id,'DELETE FROM categories WHERE id='+cat.id]) {
    const before=await snapshot(); await expect(db.prepare(sql).run()).rejects.toThrow(); expect(await snapshot()).toEqual(before);
  }
  await own.cleanup();
});
it('checks every trim character, allowed non-trim characters and Unicode lengths',async()=>{
  for(const cp of [9,10,11,12,13,32,160,5760,8192,8193,8194,8195,8196,8197,8198,8199,8200,8201,8202,8232,8233,8239,8287,12288,65279]) {
    for(const value of [String.fromCodePoint(cp)+'x','x'+String.fromCodePoint(cp)]) await expect(db.prepare('INSERT INTO categories(name) VALUES (?)').bind(value).run()).rejects.toThrow();
  }
  for(const name of ['😀'.repeat(100),'é'.repeat(50),... [133,6158,8203].map(cp=>String.fromCodePoint(cp)+'x')]) {
    const row:any=await db.prepare('INSERT INTO categories(name) VALUES (?) RETURNING *').bind(name).first(); own.categories.add(row.id); expect(row.name).toBe(name);
  }
  await own.cleanup();
});

it('protects unused identities and generates nonreused IDs including SQL NULL',async()=>{
 const c:any=await db.prepare("INSERT INTO categories(id,name) VALUES (NULL,'Disposable identity') RETURNING *").first(); own.categories.add(c.id);
 const before=await snapshot();await expect(db.prepare('UPDATE categories SET id=? WHERE id=?').bind(c.id+100,c.id).run()).rejects.toThrow('immutable');expect(await snapshot()).toEqual(before);
 const b:any=await insertBook({...valid,category_id:c.id,id:null});own.books.add(b.id);
 for(const id of [0,-1,9007199254740992]) {
  const before=await snapshot();await expect(insertBook({...valid,category_id:c.id,isbn:'9780000000092',id})).rejects.toThrow();await expect(db.prepare('INSERT INTO categories(id,name) VALUES (?,?)').bind(id,'Invalid').run()).rejects.toThrow();expect(await snapshot()).toEqual(before);
 }
 const snap=await snapshot();await expect(insertBook({...valid,category_id:c.id,id:b.id,isbn:'9780000000092'})).rejects.toThrow();await expect(insertBook({...valid,category_id:c.id})).rejects.toThrow();expect(await snapshot()).toEqual(snap);
 await db.prepare('DELETE FROM books WHERE id=?').bind(b.id).run();own.books.delete(b.id);
 const next:any=await insertBook({...valid,category_id:c.id,isbn:'9780000000092'});own.books.add(next.id);expect(next.id).toBeGreaterThan(b.id);await own.cleanup();
 const nextCat:any=await db.prepare("INSERT INTO categories(name) VALUES ('Disposable identity') RETURNING *").first();own.categories.add(nextCat.id);expect(nextCat.id).toBeGreaterThan(c.id);await own.cleanup();
});

it('covers required omissions, defaults, affinity and every book text trim boundary',async()=>{
 const c:any=await db.prepare("INSERT INTO categories(name) VALUES ('Additional boundaries') RETURNING *").first();own.categories.add(c.id);
 const base:any={...valid,category_id:c.id,isbn:'9780000000040'};delete base.description;
 for(const field of ['category_id','isbn','title','author','price_cents','stock']) {const value={...base};delete value[field];const before=await snapshot();await expect(insertBook(value)).rejects.toThrow();expect(await snapshot()).toEqual(before);}
 const b:any=await insertBook({...base,price_cents:'0',stock:1.0});own.books.add(b.id);expect(b.description).toBe('');expect(b.price_cents).toBe(0);
 for(const field of ['title','author'])for(const cp of [9,10,11,12,13,32,160,5760,8192,8193,8194,8195,8196,8197,8198,8199,8200,8201,8202,8232,8233,8239,8287,12288,65279])for(const value of [String.fromCodePoint(cp)+'x','x'+String.fromCodePoint(cp)]) {
 const before=await snapshot();await expect(insertBook({...base,isbn:'9780000000041',[field]:value})).rejects.toThrow();await expect(db.prepare('UPDATE books SET '+field+'=? WHERE id=?').bind(value,b.id).run()).rejects.toThrow();expect(await snapshot()).toEqual(before);
 }
 for(const field of ['title','author','description']) {
 const max=field==='description'?2000:200;const value='😀'.repeat(max);
 await db.prepare('UPDATE books SET '+field+'=? WHERE id=?').bind(value,b.id).run();expect((await db.prepare('SELECT * FROM books WHERE id=?').bind(b.id).first() as any)[field]).toBe(value);
 }
 await own.cleanup();
});

it('accepts zero price/stock and nonunique title and author with distinct ISBNs',async()=>{
 const c:any=await db.prepare("INSERT INTO categories(name) VALUES ('Read-only integrity') RETURNING *").first();own.categories.add(c.id);
 for(const isbn of ['9781000000901','9781000000902']){const b:any=await insertBook({...valid,category_id:c.id,isbn,title:'Shared',author:'Shared',price_cents:0,stock:0});own.books.add(b.id);expect(b).toMatchObject({isbn,title:'Shared',author:'Shared',price_cents:0,stock:0});}
 await own.cleanup();
});
