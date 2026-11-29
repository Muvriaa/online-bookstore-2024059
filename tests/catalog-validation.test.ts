import { expect, it } from 'vitest';
import { parseBody, pathId, pagination } from '../src/catalog/validation';
it('validates JSON shape/media and safe identifiers',async()=>{
  for(const body of ['null','[]','1','"x"']) await expect(parseBody(new Request('https://test',{method:'POST',headers:{'content-type':'application/json'},body}))).rejects.toMatchObject({status:400});
  await expect(parseBody(new Request('https://test',{method:'POST',body:'{}'}))).rejects.toMatchObject({status:415});
  await expect(parseBody(new Request('https://test',{method:'POST',headers:{'content-type':'application/json'},body:'{'}))).rejects.toMatchObject({status:400,code:'INVALID_JSON'});
  for(const id of ['0','-1','1.5','1x','9007199254740992','']) expect(()=>pathId(id)).toThrow();
  expect(pathId('9007199254740991')).toBe(9007199254740991);
});
it('uses exact offsets and rejects invalid or repeated supported pagination',()=>{
  const p=pagination(new URLSearchParams('page=9007199254740991&page_size=100'));
  expect(p.offset).toBe(900719925474099000n);
  for(const query of ['page=0','page=1.5','page_size=101','page=1&page=2','page_size=2&page_size=3','page=9007199254740992']) expect(()=>pagination(new URLSearchParams(query))).toThrow();
});

import { bookInput,textField,searchQuery,whitelist } from '../src/catalog/validation';
it('enforces every original book JSON type and null boundary',()=>{
 const valid={category_id:1,isbn:'1234567890123',title:'x',author:'y',price_cents:0,stock:0};
 for(const field of Object.keys(valid)) {const missing:any={...valid};delete missing[field];expect(()=>bookInput(missing,true)).toThrow();}
 for(const field of [...Object.keys(valid),'description'])for(const value of [null,true,[],{}])expect(()=>bookInput({...valid,[field]:value},true)).toThrow();
 for(const field of ['price_cents','stock'])for(const value of ['1',-1,1.5,2147483648])expect(()=>bookInput({...valid,[field]:value},true)).toThrow();
 for(const value of ['1',0,-1,1.5,9007199254740992])expect(()=>bookInput({...valid,category_id:value},true)).toThrow();
 for(const value of ['123456789012','12345678901234','１２３４５６７８９０１２３',' 1234567890123'])expect(()=>bookInput({...valid,isbn:value},true)).toThrow();
 for(const field of ['id','category_name','unknown'])for(const value of [null,1])expect(()=>bookInput({...valid,[field]:value},true)).toThrow();
 expect(bookInput({...valid,stock:2147483647,price_cents:2147483647,description:'  '},true).description).toBe('  ');
 expect(bookInput(valid,true).description).toBe('');expect(bookInput({title:' same '},false)).toEqual({title:'same'});expect(()=>bookInput({},false)).toThrow();
});
it('counts code points and implements full trim semantics for every textual field',()=>{
 for(const [field,max,min,trim] of [['name',100,1,true],['title',200,1,true],['author',200,1,true],['description',2000,0,false],['q',100,1,true]] as const) {
  expect(textField('😀'.repeat(max),field,max,min,trim)).toBe('😀'.repeat(max));expect(()=>textField('😀'.repeat(max+1),field,max,min,trim)).toThrow();
  expect(textField('é'.repeat(max/2),field,max,min,trim)).toHaveLength(max);expect(()=>textField('x'+String.fromCharCode(0),field,max,min,trim)).toThrow();
  if(trim)for(const cp of [9,10,11,12,13,32,160,5760,8192,8193,8194,8195,8196,8197,8198,8199,8200,8201,8202,8232,8233,8239,8287,12288,65279])expect(textField(String.fromCodePoint(cp)+'x'+String.fromCodePoint(cp),field,max)).toBe('x');
 }
 for(const q of ['', ' ', 'x'.repeat(101),String.fromCharCode(0)])expect(()=>searchQuery(new URLSearchParams({q}))).toThrow();
 expect(searchQuery(new URLSearchParams())).toBeUndefined();expect(searchQuery(new URLSearchParams({q:' sql '}))).toBe('sql');
 expect(()=>whitelist({id:null},['name'])).toThrow();
});

it('category names and query integers reject original invalid representations',()=>{
 for(const name of [null,0,true,[],{},'', '   ', 'x'.repeat(101)])expect(()=>textField(name,'name',100)).toThrow();
 for(const n of ['', 'NaN','Infinity','1x','1.1','-1','9007199254740992'])for(const field of ['page','page_size'])expect(()=>pagination(new URLSearchParams({[field]:n}))).toThrow();
 expect(pagination(new URLSearchParams('page_size=100')).page_size).toBe(100);
 for(const cp of [133,6158,8203]){const s=String.fromCodePoint(cp)+'x'+String.fromCodePoint(cp);expect(textField(s,'name',100)).toBe(s);}
});
