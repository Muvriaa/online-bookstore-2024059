import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const out='specs/001-catalog-search/evidence/';
const load=n=>JSON.parse(readFileSync(out+n,'utf8'));
const api=load('http-restart-resumed.json'), priorSQL=load('SQL-integrity.json');
const preserved=['SQL-integrity.json','diagnostic-integrity_check.json','http-restart-resumed.json','evidence-validation-resumed.json','vitest-final.log','typecheck.log'];
const hash=n=>createHash('sha256').update(readFileSync(out+n)).digest('hex');
const hashes=Object.fromEntries(preserved.map(n=>[n,hash(n)]));
const snapshot="SELECT * FROM categories ORDER BY id; SELECT * FROM books ORDER BY id; SELECT name,seq FROM sqlite_sequence WHERE name IN ('books','categories') ORDER BY name;";
function sql(state,command){
 const args=['node_modules/wrangler/bin/wrangler.js','d1','execute','bookstore-db','--local','--persist-to',state,'--command',command,'--json'];
 const r=spawnSync(process.execPath,args,{encoding:'utf8',env:{...process.env,WRANGLER_LOG_PATH:process.cwd()+'/.wrangler/logs',WRANGLER_SEND_METRICS:'false'}});
 let data;try{data=JSON.parse(r.stdout);}catch{}
 return {command:[process.execPath,...args].map(v=>JSON.stringify(v)).join(' '),status:r.status,signal:r.signal,stdout:r.stdout,stderr:r.stderr,data};
}
function rows(r){assert.equal(r.status,0,r.stdout+r.stderr);assert.ok(Array.isArray(r.data));assert.ok(r.data.every(v=>v.success===true));return r.data.map(v=>v.results);}
for(const [label,state,prior] of [['sql',priorSQL.state,priorSQL.after],['api',api.state,api.after]]){
 assert.ok(state.startsWith('.wrangler/'));assert.ok(existsSync(state),'Preserved state must exist');
 const record={date:'2026-11-25',approval:'Student approved T034 quick_check + foreign_key_check substitution; full integrity_check remains unavailable (SQLITE_AUTH).',label,state,priorSnapshot:label==='api'?'http-restart-resumed.json:after':'SQL-integrity.json:after',checks:[],pass:false};
 const save=()=>writeFileSync(out+'T034-approved-'+label+'.json',JSON.stringify(record,null,2)+'\n');
 try{
 record.before=sql(state,snapshot);save();assert.deepEqual(rows(record.before),rows(prior));record.matchesPreservedSnapshot=true;
 for(const pragma of ['quick_check','foreign_key_check']){
 const check={pragma,result:sql(state,'PRAGMA '+pragma+';')};record.checks.push(check);save();
 assert.deepEqual(rows(check.result),pragma==='quick_check'?[[{quick_check:'ok'}]]:[[]]);check.expectedResultPass=true;
 check.after=sql(state,snapshot);save();assert.deepEqual(rows(check.after),rows(record.before));check.unchangedSnapshot=true;save();
 }
 record.preservedEvidenceHashes=hashes;assert.deepEqual(Object.fromEntries(preserved.map(n=>[n,hash(n)])),hashes);record.priorEvidenceUnchanged=true;record.pass=true;save();console.log(label+': quick_check=ok; foreign_key_check=[]; all statuses=0; full rows/sequences unchanged and match preserved snapshot; PASS');
 }catch(e){record.error=e.message;save();throw e;}
}
