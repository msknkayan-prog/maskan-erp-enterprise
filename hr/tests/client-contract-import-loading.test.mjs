import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scopeImportedContract} from '../lib/client-contract-import-review.mjs';
const src=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
const reviewUI=readFileSync(new URL('../app/client-contract-import-review.tsx',import.meta.url),'utf8');
const factory=new Function('env','identity','scopeImportedContract',src.replace(/^import\b[^;\n]*;\r?\n/gm,'').replace(/^export /gm,'')+'\nreturn GET;');
const admin={role:'admin',companies:'*',projects:'*',email:'admin@example.invalid'};
const source=[{id:'r1',company:'A',project_record_ids:['p1'],source_values:{a:null}},{id:'r2',company:'B',project_record_ids:['p2'],source_values:{a:0}}];
function fixture(actor=admin) {
 const events=[];const db={prepare(sql){return {sql,async read(){events.push(['read',sql]);if(sql.includes('client_contract_import_review'))return {results:source};if(sql.includes("module='projects'"))return {results:[{id:'p1',company:'A',data:JSON.stringify({manager_email:'manager@example.invalid'})}]};throw Error('unexpected read '+sql)},async first(){events.push(['write-transaction',sql]);assert.match(sql,/auto_generate_client_claims/);return {ok:true}}}},async readBatch(stmts){events.push(['readBatch',stmts.length]);return stmts.map(s=>({results:s.sql.includes('FROM client_contracts')?[{id:'c1',company:'A'}]:s.sql.includes('FROM client_claims')?[{id:'q1',contract_id:'c1'},{id:'q2',contract_id:'other'}]:[]}))}};
 const get=factory({DB:db},async()=>actor,scopeImportedContract);
 return {events,call:async qs=>{const r=await get(new Request('https://example.invalid/client-finance?'+qs));return {status:r.status,body:await r.json()}}};
}
test('import register loads independently in one read-only query and keeps complete raw source',async()=>{const f=fixture();const {status,body}=await f.call('import_review=1');assert.equal(status,200);assert.deepEqual(body.contract_import_review,source);assert.equal(f.events.length,1);assert.equal(f.events[0][0],'read');assert.ok(!f.events.some(e=>String(e).includes('auto_generate_client_claims')))});
test('import register denies a role without view permission before any query',async()=>{const f=fixture({...admin,role:'project_manager',permissions:{}});assert.equal((await f.call('import_review=1')).status,403);assert.equal(f.events.length,0)});
test('import endpoint restricts cross-company and manager-scope rows',async()=>{const f=fixture({...admin,role:'project_manager',email:'manager@example.invalid',companies:'["A"]',permissions:{'client_finance:view':true}});const {body,status}=await f.call('import_review=1');assert.equal(status,200);assert.deepEqual(body.contract_import_review,source.slice(0,1))});
test('active ledger reads in one batch without importing or counting pending workbook rows',async()=>{const f=fixture();const {body,status}=await f.call('exclude_import_review=1');assert.equal(status,200);assert.deepEqual(body.contract_import_review,[]);assert.deepEqual(body.claims,[{id:'q1',contract_id:'c1'}]);assert.deepEqual(f.events.map(e=>e[0]),['write-transaction','readBatch']);assert.equal(f.events[1][1],7)});
test('legacy client-finance response includes review rows without counting them as financial contracts',async()=>{const f=fixture();const {body,status}=await f.call('');assert.equal(status,200);assert.equal(body.contracts.length,1);assert.deepEqual(body.contract_import_review,source);assert.equal(body.claims.length,1)});
test('imported register always renders status and retry, independently from active ledger state',()=>{assert.match(ui,/client-finance\?import_review=1/);assert.match(ui,/client-finance\?exclude_import_review=1/);assert.match(ui,/reloadImported\(\);reload\(\)/);assert.match(ui,/<ContractImportReview rows=\{importedRows\} loading=\{importedLoading\}/);assert.doesNotMatch(reviewUI,/if\(!scoped\.length\)return null/);assert.match(reviewUI,/إعادة المحاولة/);assert.match(reviewUI,/جارٍ تحميل العقود المستوردة/)});
