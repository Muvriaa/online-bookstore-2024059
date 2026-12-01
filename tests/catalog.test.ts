import { beforeAll, afterEach, expect, it, vi } from 'vitest';
import { exports } from 'cloudflare:workers';
import schema from '../migrations/0001_catalog.sql?raw';
import { db,migrate,snapshot,ownedFixtures } from './helpers/catalog';
import { catalog } from '../src/catalog/routes';
beforeAll(()=>migrate(schema.split('-- statement-break')));
const own=ownedFixtures();
afterEach(()=>own.cleanup());
async function api(path:string) {return exports.default.fetch('https://test/api/'+path);}
async function category(name='Fixture') {const c:any=await db.prepare('INSERT INTO categories(name) VALUES (?) RETURNING *').bind(name).first();own.categories.add(c.id);return c;}
async function book(category_id:number, i:number, title='Book', author='Author',description='') {const b:any=await db.prepare('INSERT INTO books(category_id,isbn,title,author,description,price_cents,stock) VALUES (?,?,?,?,?,?,?) RETURNING *').bind(category_id,String(9781000000000+i),title,author,description,0,0).first();own.books.add(b.id);return b;}
async function read(path:string,status=200) {const before=await snapshot();const response=await api(path);expect(response.status).toBe(status);const body:any=await response.json();expect(await snapshot()).toEqual(before);return body;}
it('rejects all public mutations before parsing bodies or accessing storage',async()=>{
 const c=await category();const b=await book(c.id,1);const prepare=vi.fn(()=>{throw new Error('storage accessed');});
 for(const path of ['books','categories','books/'+b.id,'categories/'+c.id,'books/invalid'])for(const method of ['POST','PATCH','DELETE','PUT']){
 const before=await snapshot();const init={method,headers:{'content-type':'application/json'},body:'{'};
 const r=await exports.default.fetch('https://test/api/'+path,init);expect(r.status).toBe(405);expect((await r.json() as any).error.code).toBe('METHOD_NOT_ALLOWED');expect(await snapshot()).toEqual(before);
 const response=await catalog(new Request('https://test/api/'+path,init),{DB:{prepare}} as any);expect(response!.status).toBe(405);
 }expect(prepare).not.toHaveBeenCalled();
});
it('preserves item/category GET compatibility and missing/invalid IDs',async()=>{
 const c=await category();const b=await book(c.id,2);
 expect(await read('books/'+b.id)).toEqual({...b,category_name:c.name});expect(await read('categories/'+c.id)).toEqual(c);
 expect((await read('categories?page_size=1')).items).toEqual([c]);
 for(const path of ['books','categories']){expect((await read(path+'/0',400)).error.field).toBe('id');expect((await read(path+'/999999',404)).error.code).toBe('NOT_FOUND');}
});

it('US1 browses all 45 books as 20/20/5 with exact fields and unchanged reads',async()=>{
 expect(await read('books')).toEqual({items:[],page:1,page_size:20,total:0});
 const c=await category();const rows:any[]=[];for(let i=0;i<45;i++)rows.push(await book(c.id,100+i,'Book '+i));
 const ids:number[]=[];
 for(let page=1;page<=3;page++){const data=await read(page===1?'books':'books?page='+page);expect(data).toMatchObject({page,page_size:20,total:45});expect(data.items).toEqual(rows.slice((page-1)*20,page*20).map(b=>({...b,category_name:c.name})));expect(data.items).toHaveLength(page===3?5:20);ids.push(...data.items.map((b:any)=>b.id));}
 expect(ids).toEqual(rows.map(b=>b.id));expect(new Set(ids).size).toBe(45);expect(rows.every(b=>b.stock===0)).toBe(true);
});

it('US2 searches title OR author once, ASCII-only, literal punctuation and filtered pages',async()=>{
 const c=await category('CategoryOnly');const rows=[];
 for(const [i,title,author,description] of [[0,"Book É %_ quote'",'Writer',''],[1,'Other','book é',''],[2,'Book','Book',''],[3,'Nothing','Nobody','DescriptionOnly']] as const)rows.push(await book(c.id,200+i,title,author,description));
 for(const q of ['Book','book',' BOOK ']){const d=await read('books?q='+encodeURIComponent(q));expect(d.items.map((b:any)=>b.id)).toEqual(rows.slice(0,3).map(b=>b.id));expect(d.total).toBe(3);}
 for(const [q,index]of [['É',0],['é',1],['%',0],['_',0],["'",0]] as const)expect((await read('books?q='+encodeURIComponent(q))).items.map((b:any)=>b.id)).toEqual([rows[index].id]);
 for(const q of ['CategoryOnly','DescriptionOnly','unmatched',"' OR 1=1 --"])expect((await read('books?q='+encodeURIComponent(q))).items).toEqual([]);
 for(let page=1;page<=4;page++){const d=await read('books?q=book&page_size=1&page='+page);expect(d.total).toBe(3);expect(d.items.map((b:any)=>b.id)).toEqual(page<4?[rows[page-1].id]:[]);}
 for(const q of ['', ' ', '\0','x'.repeat(101)])expect((await read('books?q='+encodeURIComponent(q),400)).error.field).toBe('q');
 await read('books?q=a&q=b',400);expect((await read('books?q='+ 'x'.repeat(100))).items).toEqual([]);
});

it('US3 validates pagination and exact filtered ordering before slicing',async()=>{
 const c=await category();const rows=[];for(let i=0;i<45;i++)rows.push(await book(c.id,300+i,i%2?'Other':'Needle'));
 expect(await read('books?page_size=1')).toMatchObject({page:1,page_size:1,total:45,items:[{...rows[0],category_name:c.name}]});
 expect((await read('books?page_size=100')).items.map((b:any)=>b.id)).toEqual(rows.map(b=>b.id));
 for(const page of ['46','9007199254740991'])expect(await read('books?page='+page+'&page_size=100')).toMatchObject({items:[],total:45,page:Number(page),page_size:100});
 for(const field of ['page','page_size'])for(const value of ['0','-1','1.5','abc','','9007199254740992','Infinity'])await read('books?'+field+'='+value,400);
 for(const query of ['page_size=101','page=1&page=2','page_size=1&page_size=2'])await read('books?'+query,400);
 const matches=rows.filter((_,i)=>i%2===0);const data=await read('books?q=needle&page=2&page_size=10');expect(data.total).toBe(23);expect(data.items.map((b:any)=>b.id)).toEqual(matches.slice(10,20).map(b=>b.id));
});

it('sanitizes prepare, count, item and individual read failures without empty success',async()=>{
 for(const path of ['books','categories','books/1','categories/1'])for(const failAt of ['prepare','count','items']){
 const before=await snapshot();const fake:any={DB:{prepare(){if(failAt==='prepare')throw new Error('SECRET SQL credential stack');return {bind(){return this;},async first(){if(failAt==='count'||path.includes('/'))throw new Error('SECRET count/read');return {total:1};},async all(){throw new Error('SECRET items');}};}}};
 const response=await catalog(new Request('https://test/api/'+path),fake);expect(response!.status).toBe(500);expect(await response!.json()).toEqual({error:{code:'INTERNAL_ERROR',message:'The catalog service could not complete the request'}});expect(await snapshot()).toEqual(before);
 }
});
