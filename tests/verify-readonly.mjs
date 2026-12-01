import {spawnSync,spawn} from 'node:child_process';
import {mkdirSync,writeFileSync,readFileSync,createWriteStream} from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const run='read-only-'+Date.now()+'-'+randomUUID().slice(0,8);
const state='.wrangler/'+run,out='specs/001-catalog-search/evidence/'+run;
mkdirSync(state);mkdirSync(out);
const env={...process.env,WRANGLER_LOG_PATH:process.cwd()+'/'+state+'/logs',WRANGLER_SEND_METRICS:'false'};
const records=[];let serial=0;
function sql(command){const args=['node_modules/wrangler/bin/wrangler.js','d1','execute','bookstore-db','--local','--persist-to',state,'--command',command,'--json'];const r=spawnSync(process.execPath,args,{env,encoding:'utf8'});let data;try{data=JSON.parse(r.stdout);}catch{}const result={command:[process.execPath,...args],status:r.status,stdout:r.stdout,stderr:r.stderr,data};writeFileSync(out+'/'+(++serial)+'.json',JSON.stringify(result,null,2));return result;}
function rows(r){assert.equal(r.status,0,r.stderr);return r.data.map(x=>x.results);}
const snapSQL="SELECT * FROM categories ORDER BY id; SELECT * FROM books ORDER BY id; SELECT name,seq FROM sqlite_sequence WHERE name IN ('books','categories') ORDER BY name;";
const snapshot=()=>rows(sql(snapSQL));
const literal=x=>"'"+String(x).replaceAll("'","''")+"'";
rows(sql(readFileSync('migrations/0001_catalog.sql','utf8')));
let fixture="INSERT INTO categories(id,name) VALUES (1,'CategoryOnly');";
const expected=[];
for(let i=1;i<=45;i++){const title=i===1?'Book É %_ quote\'':i===2?'Other':i===3?'Book':'Volume '+i;const author=i===2?'book é':i===3?'Book':'Writer';const description='DescriptionOnly';expected.push({id:i,category_id:1,isbn:String(9782000000000+i),title,author,description,price_cents:0,stock:0});fixture+='INSERT INTO books(id,category_id,isbn,title,author,description,price_cents,stock) VALUES ('+[i,1,literal(String(9782000000000+i)),literal(title),literal(author),literal(description),0,0].join(',')+');';}
rows(sql(fixture));const before=snapshot();assert.deepEqual(before[1],expected);
const negatives={duplicate:"isbn='9782000000002'",isbn_short:"isbn='123'",isbn_long:"isbn='12345678901234'",isbn_nondigit:"isbn='１２３４５６７８９０１２３'",category_missing:'category_id=999999',price_negative:'price_cents=-1',stock_negative:'stock=-1',price_fraction:'price_cents=1.5',stock_fraction:'stock=1.5',title_blank:"title=''",author_blank:"author=''"};
for(const f of ['category_id','isbn','title','author','price_cents','stock'])negatives[f+'_null']=f+'=NULL';
for(const [id,set]of Object.entries(negatives)){const prior=snapshot();const r=sql('UPDATE books SET '+set+' WHERE id=1');assert.notEqual(r.status,0);assert.match(r.stdout+r.stderr,/constraint/i);assert.deepEqual(snapshot(),prior);records.push({id,pass:true});}
assert.deepEqual(rows(sql("SELECT lower('Book') AS ascii,lower('É') AS nonascii;")),[[{ascii:'book',nonascii:'É'}]]);
const ids=[];for(let page=1;page<=3;page++){const result=rows(sql('SELECT id FROM books ORDER BY id LIMIT 20 OFFSET '+((page-1)*20)))[0];assert.equal(result.length,page===3?5:20);ids.push(...result.map(x=>x.id));}assert.deepEqual(ids,expected.map(b=>b.id));
for(const [q,want]of [['book',[1,2,3]],['Book',[1,2,3]],['É',[1]],['é',[2]],['CategoryOnly',[]],['DescriptionOnly',[]]]){const v=literal(q);assert.deepEqual(rows(sql('SELECT id FROM books WHERE instr(lower(title),lower('+v+'))>0 OR instr(lower(author),lower('+v+'))>0 ORDER BY id'))[0].map(x=>x.id),want);}
assert.deepEqual(snapshot(),before);
let child;
const responses=[];
async function http(path,status=200,method='GET'){const r=await fetch('http://127.0.0.1:18787'+path,{method,...(method==='GET'?{}:{body:'{'})});const body=await r.json();responses.push({path,method,status:r.status,body});assert.equal(r.status,status);return body;}
try{
 child=spawn(process.execPath,['node_modules/wrangler/bin/wrangler.js','dev','--local','--ip','127.0.0.1','--port','18787','--persist-to',state],{env,stdio:['ignore','pipe','pipe']});const log=createWriteStream(out+'/server.log');child.stdout.pipe(log);child.stderr.pipe(log);
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Server readiness timeout')),30000);child.stdout.on('data',d=>{if(d.toString().includes('Ready on')){clearTimeout(timer);resolve();}});child.once('exit',c=>{clearTimeout(timer);reject(new Error('Server exited '+c));});});
 assert.deepEqual(await http('/api/health'),{status:'ok',service:'online-bookstore',phase:'starter'});
 const all=[];for(let p=1;p<=3;p++){const d=await http('/api/books?page='+p);assert.equal(d.total,45);assert.equal(d.items.length,p===3?5:20);all.push(...d.items.map(({category_name,...b})=>b));}assert.deepEqual(all,expected);
 for(const [q,want]of [['book',[1,2,3]],['Book',[1,2,3]],['É',[1]],['é',[2]],['CategoryOnly',[]],['DescriptionOnly',[]],['%', [1]],['_',[1]],["'",[1]]])assert.deepEqual((await http('/api/books?q='+encodeURIComponent(q))).items.map(b=>b.id),want);
 assert.equal((await http('/api/books?page_size=1')).items.length,1);assert.equal((await http('/api/books?page_size=100')).items.length,45);assert.deepEqual((await http('/api/books?page=9007199254740991&page_size=100')).items,[]);
 assert.deepEqual((await http('/api/books?q=book&page_size=1&page=2')).items.map(b=>b.id),[2]);
 for(const q of ['page=0','page=-1','page=1.5','page=abc','page_size=101','page=1&page=2','q=','q=a&q=b','q=%00','q='+ 'x'.repeat(101)])await http('/api/books?'+q,400);
 for(const path of ['/api/books','/api/books/1','/api/categories','/api/categories/1']){await http(path);for(const method of ['POST','PATCH','DELETE','PUT'])await http(path,405,method);}
}finally{if(child&&child.exitCode===null)await new Promise((resolve,reject)=>{child.once('exit',resolve);child.kill('SIGINT');setTimeout(()=>reject(new Error('Stop timeout')),15000).unref();});writeFileSync(out+'/http.json',JSON.stringify(responses,null,2));}
assert.deepEqual(snapshot(),before);assert.deepEqual(rows(sql('PRAGMA foreign_key_check;')),[[]]);
writeFileSync(out+'/summary.json',JSON.stringify({pass:true,state,sqlCommands:serial,negativeCases:records,httpChecks:responses.length,fixtureBooks:45},null,2));console.log(JSON.stringify({pass:true,evidence:out,state,sqlCommands:serial,negativeCases:records.length,httpChecks:responses.length}));
