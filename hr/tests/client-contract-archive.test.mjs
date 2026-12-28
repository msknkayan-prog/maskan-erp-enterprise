import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
const factory=new Function('env','identity',src.replace(/^import\b[^;\n]*;\r?\n/gm,'').replace(/^export /gm,'')+'\nreturn POST;');
const admin={role:'admin',companies:'*',email:'admin@example.invalid'};
function fixture(actor=admin,{status='completed',linked=0,opening=0}={}){
 const contract={id:'c',company:'شركة أ',contract_no:'0001',contract_status:status,opening_received:opening,base_ex_vat:1000};
 const audit=[],sqls=[];
 const db={transaction:async f=>f(),prepare(sql){sqls.push(sql);return {bind(...args){return {
 async first(){if(sql.startsWith('SELECT * FROM client_contracts'))return {...contract};if(sql.startsWith('SELECT count(*)'))return {n:linked};if(sql.startsWith('SELECT details FROM audit'))return audit.findLast(x=>x.action==='client_contract_archived');throw Error('Unexpected query: '+sql)},
 async run(){if(sql.includes("SET contract_status='archived'"))contract.contract_status='archived';else if(sql.includes('SET contract_status=?'))contract.contract_status=args[0];else if(sql.startsWith('INSERT INTO audit'))audit.push({action:args[3],details:args[5]});else throw Error('Unexpected mutation: '+sql);}
 }}}}};
 const post=factory({DB:db},async()=>actor);
 return {contract,audit,sqls,async action(action){const r=await post(new Request('https://example.invalid/client-finance',{method:'POST',body:JSON.stringify({action,contract_id:'c'})}));return {status:r.status,body:await r.json()}}};
}
for(const action of ['delete_contract','archive_contract'])for(const linked of [0,2])test(action+' retains contract and data, restores previous status (linked '+linked+')',async()=>{
 const f=fixture(admin,{linked,opening:linked*200});const before={...f.contract};
 const archived=await f.action(action);assert.equal(archived.status,200);assert.equal(archived.body.archived,true);assert.equal(f.contract.contract_status,'archived');assert.equal(f.contract.opening_received,before.opening_received);
 assert.ok(!f.sqls.some(q=>/DELETE FROM/i.test(q)));assert.equal(JSON.parse(f.audit[0].details).prior_status,'completed');
 assert.equal((await f.action('restore_contract')).status,200);assert.deepEqual(f.contract,before);assert.equal(f.audit[1].action,'client_contract_restored');
});
test('no archive or restore without role/permission or within another company',async()=>{
 for(const actor of [{role:'hr',companies:'*',email:'hr@example.invalid',permissions:{}},{role:'finance',companies:'*',email:'f@example.invalid',permissions:{'client_finance:delete':false}},{role:'finance',companies:'["شركة ب"]',email:'f@example.invalid',permissions:{}}]){
  const f=fixture(actor);assert.equal((await f.action('archive_contract')).status,403);assert.equal(f.contract.contract_status,'completed');assert.equal(f.audit.length,0);
  const archived=fixture(actor,{status:'archived'});assert.equal((await archived.action('restore_contract')).status,403);assert.equal(archived.contract.contract_status,'archived');
 }
});
test('archived legacy contract without prior audit status restores to active',async()=>{const f=fixture(admin,{status:'archived'});assert.equal((await f.action('restore_contract')).status,200);assert.equal(f.contract.contract_status,'active')});
test('register separates archived rows, puts archive/restore actions in the table, and avoids archived receivables',()=>{
 assert.match(ui,/showArchived\?c.contract_status==='archived':c.contract_status!=='archived'/);
 const review=readFileSync(new URL('../app/client-contract-import-review.tsx',import.meta.url),'utf8');
 assert.match(review,/archived:'العقود المحذوفة'/);
 assert.match(review,/stateFilter==='all'\?r.review_status!=='archived'/);
 assert.match(review,/ledgerActions\(financial\)/);
 assert.match(ui,/onClick=\{\(\)=>archiveContract\(c\)\}/);
 assert.match(ui,/onClick=\{\(\)=>restoreContract\(c\)\}/);
 assert.match(ui,/companyContracts.some\(c=>c.id===cl.contract_id&&c.contract_status!=='archived'\)/);
});
