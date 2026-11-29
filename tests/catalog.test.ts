import { beforeAll, expect, it } from 'vitest';
import { exports } from 'cloudflare:workers';
import schema from '../migrations/0001_catalog.sql?raw';
import { db,migrate,snapshot,ownedFixtures } from './helpers/catalog';
beforeAll(()=>migrate(schema.split('-- statement-break')));
const own=ownedFixtures();
async function api(path:string,method='GET',body?:unknown) {return exports.default.fetch('https://test/api/'+path,{method,...(body===undefined?{}:{headers:{'content-type':'application/json'},body:JSON.stringify(body)})});}
it('category lifecycle, validation, unchanged failures and referenced deletion',async()=>{
 let r=await api('categories','POST',{name:'  Owned category  '});expect(r.status).toBe(201);const c:any=await r.json();own.categories.add(c.id);expect(c.name).toBe('Owned category');
 expect(await (await api('categories/'+c.id)).json()).toEqual(c);
 expect(await (await api('categories/'+c.id,'PATCH',{name:'Renamed'})).json()).toEqual({...c,name:'Renamed'});
 for(const body of [{},{id:null},{name:null},{name:' '},{name:1},{name:'x'.repeat(101)},{name:'valid',extra:true}]) {
  const before=await snapshot();expect((await api('categories/'+c.id,'PATCH',body)).status).toBe(400);expect(await snapshot()).toEqual(before);
 }
 const b:any=await db.prepare("INSERT INTO books(category_id,isbn,title,author,price_cents,stock) VALUES (?,'9780000000099','Fixture','Verifier',0,0) RETURNING *").bind(c.id).first();own.books.add(b.id);
 const before=await snapshot();expect((await api('categories/'+c.id,'DELETE')).status).toBe(409);expect(await snapshot()).toEqual(before);
 await db.prepare('DELETE FROM books WHERE id=?').bind(b.id).run();own.books.delete(b.id);
 r=await api('categories/'+c.id,'DELETE');expect(r.status).toBe(204);expect(await r.text()).toBe('');own.categories.delete(c.id);expect((await api('categories/'+c.id)).status).toBe(404);
 expect((await api('categories','PUT')).status).toBe(405);expect((await api('categories/0')).status).toBe(400);await own.cleanup();
});

it('book CRUD preserves fields and rejects conflicts atomically',async()=>{
 const c:any=await db.prepare("INSERT INTO categories(name) VALUES ('Book fixture') RETURNING *").first();own.categories.add(c.id);
 const body={category_id:c.id,isbn:'9780000000071',title:' Title ',author:'Author',price_cents:0,stock:0};
 let r=await api('books','POST',body);expect(r.status).toBe(201);const b:any=await r.json();own.books.add(b.id);expect(b).toEqual({...body,id:b.id,title:'Title',description:'',category_name:c.name});
 expect(await (await api('books/'+b.id)).json()).toEqual(b);
 expect(await (await api('books/'+b.id,'PATCH',{title:'Changed'})).json()).toEqual({...b,title:'Changed'});
 const other:any=await db.prepare("INSERT INTO books(category_id,isbn,title,author,price_cents,stock) VALUES (?,'9780000000072','Other','Author',0,0) RETURNING *").bind(c.id).first();own.books.add(other.id);
 for(const patch of [{title:'Must not persist',category_id:999999},{title:'Must not persist',isbn:other.isbn}]) {const before=await snapshot();expect((await api('books/'+b.id,'PATCH',patch)).status).toBe(409);expect(await snapshot()).toEqual(before);}
 for(const patch of [{id:null},{category_name:'bad'},{stock:'1'},{price_cents:1.5},{title:null},{description:null},{}]) {const before=await snapshot();expect((await api('books/'+b.id,'PATCH',patch)).status).toBe(400);expect(await snapshot()).toEqual(before);}
 expect((await api('books/'+b.id,'DELETE')).status).toBe(204);own.books.delete(b.id);expect((await api('books/'+b.id)).status).toBe(404);await own.cleanup();
});

it('browses joined records in exact ascending pages and preserves reads',async()=>{
 const c:any=await db.prepare("INSERT INTO categories(name) VALUES ('Browse fixture') RETURNING *").first();own.categories.add(c.id);
 const ids:number[]=[];
 for(let i=0;i<6;i++){const b:any=await db.prepare('INSERT INTO books(category_id,isbn,title,author,price_cents,stock) VALUES (?,?,?,?,?,?) RETURNING *').bind(c.id,'978000000006'+i,'Browse '+i,'Author',i,0).first();own.books.add(b.id);ids.push(b.id);}
 const before=await snapshot();const found:number[]=[];
 for(let page=1;page<=3;page++){const r=await api('books?page_size=2&page='+page);expect(r.status).toBe(200);const data:any=await r.json();expect(data.total).toBe(6);found.push(...data.items.map((b:any)=>b.id));expect(data.items[0].category_name).toBe(c.name);}
 expect(found).toEqual(ids);expect((await (await api('books?page=9007199254740991&page_size=100')).json() as any).items).toEqual([]);expect(await snapshot()).toEqual(before);await own.cleanup();
 expect(await (await api('books')).json()).toEqual({items:[],page:1,page_size:20,total:0});
});

it('searches literal title or author exactly once with ASCII-only folding',async()=>{
 const c:any=await db.prepare("INSERT INTO categories(name) VALUES ('Search fixture') RETURNING *").first();own.categories.add(c.id);
 const rows:any[]=[];
 for(const [i,title,author,description] of [[0,"SQL %_ quote' Ä",'SQL Smith',''],[1,'Other','Writer','description-only']]) {const b:any=await db.prepare('INSERT INTO books(category_id,isbn,title,author,description,price_cents,stock) VALUES (?,?,?,?,?,?,?) RETURNING *').bind(c.id,'978000000005'+i,title,author,description,0,0).first();own.books.add(b.id);rows.push(b);}
 const before=await snapshot();
 for(const q of ['SQL',' sql ','smith','%','_',"'",'Ä']) {const data:any=await (await api('books?q='+encodeURIComponent(q))).json();expect(data.items.map((b:any)=>b.id)).toEqual([rows[0].id]);expect(data.total).toBe(1);}
 for(const q of ['ä','description-only',"' OR 1=1 --"]) expect((await (await api('books?q='+encodeURIComponent(q))).json() as any).items).toEqual([]);
 expect(await snapshot()).toEqual(before);
 expect((await api('books?q=')).status).toBe(400);expect((await api('books?q=a&q=b')).status).toBe(400);
 await api('books/'+rows[0].id,'PATCH',{title:'Updated',author:'New'});expect((await (await api('books?q=SQL')).json() as any).items).toEqual([]);
 await api('books/'+rows[0].id,'DELETE');own.books.delete(rows[0].id);expect((await (await api('books?q=Updated')).json() as any).items).toEqual([]);await own.cleanup();
});

import { catalog } from '../src/catalog/routes';
it('sanitizes read/count/write failures and exposes stable validation envelopes',async()=>{
 const broken:any={DB:{prepare(){throw new Error('SECRET SQL stack trace');}}};
 for(const path of ['books','categories','books/1','categories/1'])for(const method of ['GET','POST','PATCH','DELETE']) {
 const item=path.includes('/');if((item&&method==='POST')||(!item&&(method==='PATCH'||method==='DELETE')))continue;
 const body=path.startsWith('categories')?{name:'x'}:{category_id:1,isbn:'1234567890123',title:'x',author:'y',stock:0,price_cents:0};
 const response=await catalog(new Request('https://test/api/'+path,{method,...(['POST','PATCH'].includes(method)?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})}),broken);
 expect(response!.status).toBe(500);expect(await response!.json()).toEqual({error:{code:'INTERNAL_ERROR',message:'The catalog service could not complete the request'}});
 }
 for(const path of ['books','categories']) {
 const r=await api(path+'/0');expect(r.status).toBe(400);expect((await r.json() as any).error).toMatchObject({code:'VALIDATION_ERROR',field:'id'});
 expect((await api(path+'/999999')).status).toBe(404);
 const response=await exports.default.fetch('https://test/api/'+path,{method:'POST',body:'{}'});expect(response.status).toBe(415);
 }
});

it('covers category paging, identical patches, reassignment and rename joins',async()=>{
 const cats:any[]=[];
 for(let i=0;i<2;i++){const res=await api('categories','POST',{name:'Duplicate permitted'});expect(res.status).toBe(201);const c:any=await res.json();own.categories.add(c.id);cats.push(c);}
 const before=await snapshot();const list:any=await (await api('categories?page_size=1')).json();expect(list.items).toEqual([cats[0]]);expect(list.total).toBe(2);
 expect((await (await api('categories?page=9007199254740991&page_size=100')).json() as any).items).toEqual([]);expect(await snapshot()).toEqual(before);
 expect(await (await api('categories/'+cats[0].id,'PATCH',{name:cats[0].name})).json()).toEqual(cats[0]);
 const body={category_id:cats[0].id,isbn:'9780000000031',title:'Same',author:'Same',price_cents:0,stock:0};
 const b:any=await (await api('books','POST',body)).json();own.books.add(b.id);
 expect((await api('books','POST',body)).status).toBe(409);
 expect((await api('books','POST',{...body,isbn:'9780000000032',category_id:999999})).status).toBe(409);
 const changed:any=await (await api('books/'+b.id,'PATCH',{category_id:cats[1].id})).json();expect(changed.category_id).toBe(cats[1].id);expect(changed.id).toBe(b.id);
 await api('categories/'+cats[1].id,'PATCH',{name:'Renamed join'});expect((await (await api('books/'+b.id)).json() as any).category_name).toBe('Renamed join');
 for(const path of ['books','categories'])for(const query of ['page=0','page=1&page=2','page_size=101','page_size=2&page_size=3'])expect((await api(path+'?'+query)).status).toBe(400);
 for(const path of ['books','categories'])for(const method of ['POST','PATCH']){const target=method==='POST'?path:path+'/'+(path==='books'?b.id:cats[0].id);expect((await api(target,method,{...(path==='books'?body:{name:'valid'}),id:null})).status).toBe(400);}
 await own.cleanup();
});

it('returns exact conflict and malformed-body codes across catalog routes',async()=>{
 const c:any=await (await api('categories','POST',{name:'Error fixture'})).json();own.categories.add(c.id);
 const body={category_id:c.id,isbn:'9780000000021',title:'Error fixture',author:'Verifier',price_cents:0,stock:0};
 const b:any=await (await api('books','POST',body)).json();own.books.add(b.id);
 for(const [path,method,payload,code]of [['books','POST',body,'DUPLICATE_ISBN'],['books/'+b.id,'PATCH',{category_id:999999},'CATEGORY_NOT_FOUND'],['categories/'+c.id,'DELETE',undefined,'CATEGORY_IN_USE']] as const){const r=await api(path,method,payload);expect(r.status).toBe(409);expect((await r.json() as any).error.code).toBe(code);}
 for(const path of ['books','categories','books/'+b.id,'categories/'+c.id]){
 const method=path.includes('/')?'PATCH':'POST';
 const malformed=await exports.default.fetch('https://test/api/'+path,{method,headers:{'content-type':'application/json'},body:'{'});expect(malformed.status).toBe(400);expect((await malformed.json() as any).error.code).toBe('INVALID_JSON');
 const unsupported=await api(path,'PUT');expect(unsupported.status).toBe(405);expect((await unsupported.json() as any).error.code).toBe('METHOD_NOT_ALLOWED');
 }
 for(const path of ['books/999999','categories/999999'])for(const method of ['GET','PATCH','DELETE']){const r=await api(path,method,method==='PATCH'?(path.startsWith('books')?{title:'x'}:{name:'x'}):undefined);expect(r.status).toBe(404);expect((await r.json() as any).error.code).toBe('NOT_FOUND');}
 await own.cleanup();
});

it('never converts count or item-query failures into empty success',async()=>{
 for(const entity of ['books','categories'])for(const failAt of ['count','items']){
 const before=await snapshot();
 const fake:any={DB:{prepare(sql:string){return {bind(){return this;},async first(){if(failAt==='count')throw new Error('SECRET count failure');return {total:1};},async all(){throw new Error('SECRET item failure');}};}}};
 const response=await catalog(new Request('https://test/api/'+entity),fake);expect(response!.status).toBe(500);const body:any=await response!.json();expect(body.error.code).toBe('INTERNAL_ERROR');expect(JSON.stringify(body)).not.toContain('SECRET');expect(await snapshot()).toEqual(before);
 }
});

it('persists exact API text and numeric boundaries and nonreused book identities',async()=>{
 const c:any=await (await api('categories','POST',{name:'😀'.repeat(100)})).json();own.categories.add(c.id);
 const body={category_id:c.id,isbn:'1234567890123',title:'😀'.repeat(200),author:'é'.repeat(100),description:' '.repeat(2000),price_cents:2147483647,stock:2147483647};
 const response=await api('books','POST',body);expect(response.status).toBe(201);const b:any=await response.json();own.books.add(b.id);expect(b).toEqual({...body,id:b.id,category_name:c.name});
 await api('books/'+b.id,'DELETE');own.books.delete(b.id);
 const next:any=await (await api('books','POST',{...body,isbn:'1234567890124'})).json();own.books.add(next.id);expect(next.id).toBeGreaterThan(b.id);await own.cleanup();
});

it('search count and items share filters across pages and omit description matches',async()=>{
 const c:any=await db.prepare("INSERT INTO categories(name) VALUES ('Search page fixture') RETURNING *").first();own.categories.add(c.id);const ids:number[]=[];
 for(let i=0;i<3;i++){const b:any=await db.prepare('INSERT INTO books(category_id,isbn,title,author,description,price_cents,stock) VALUES (?,?,?,?,?,?,?) RETURNING *').bind(c.id,'978000000000'+i,i<2?'Needle '+i:'Other',i===0?'Needle':'Verifier','Needle',0,0).first();own.books.add(b.id);if(i<2)ids.push(b.id);}
 const before=await snapshot();for(let page=1;page<=3;page++){const data:any=await (await api('books?q=needle&page_size=1&page='+page)).json();expect(data.total).toBe(2);expect(data.items.map((b:any)=>b.id)).toEqual(page<=2?[ids[page-1]]:[]);}expect(await snapshot()).toEqual(before);await own.cleanup();
});
