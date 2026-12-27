import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {contractSearchTerms,contractSearchMatch,filterImportedContractGroups,ledgerContractMatches} from '../lib/contract-search.mjs';
const base={key:'p1',name:'مشروع الــرِّياض',project_name:'مشروع النخيل',company:'شركة رياح الإعمار',codes:['REH-00012']};
const a={id:'a',review_status:'pending',customer:'شركة الأفق',source_contract_no:'00021',review_data:{project_manager:'محمد يوسف'},aliases:[{project_name:'فلل الريم القديمة',customer:'خالد'}],review_reasons:['رقم العقد غير مسجل']};
const b={id:'b',review_status:'pending',customer:'شركة المدى',source_contract_no:'00022',review_data:{project_manager:'محمد إسماعيل'},aliases:[],review_reasons:[]};
const c={id:'c',review_status:'approved',customer:'أحمد',source_contract_no:'00100',aliases:[]};
const groups=[{...base,entries:[a,b,c]}];
const ids=(query,other={})=>filterImportedContractGroups(groups,{query,...other}).flatMap(g=>g.entries.map(r=>r.id));
test('Arabic typing matches diacritics, alif variations, project code and Arabic/Persian digits',()=>{
 assert.deepEqual(ids('الرياض'),['a','b','c']);
 assert.deepEqual(ids('رياح الاعمار'),['a','b','c']);
 assert.deepEqual(ids('reh000١٢'),['a','b','c']);
 assert.deepEqual(ids('REH–۰۰۰۱۲'),['a','b','c']);
 assert.deepEqual(ids('  '),['a','b','c']);
 assert.deepEqual(ids('---'),[]);
});
test('client, contract and alias search return only matching actual rows, never sibling contracts',()=>{
 assert.deepEqual(ids('شركة الافق'),['a']);
 assert.deepEqual(ids('000٢٢'),['b']);
 assert.deepEqual(ids('فلل الريم'),['a']);
 assert.deepEqual(ids('خالد 00021'),['a']);
 assert.deepEqual(ids('00021 00022'),[]);
 assert.deepEqual(ids('رقم غير موجود'),[]);
});
test('search intersects state, responsible manager and reason on the same row',()=>{
 assert.deepEqual(ids('الرياض',{matchState:r=>r.review_status==='pending',managerFilter:'محمد إسماعيل',managerOf:r=>r.review_data?.project_manager,reasonFilter:'رقم العقد غير مسجل'}),[]);
 assert.deepEqual(ids('الرياض',{matchState:r=>r.review_status==='pending',managerFilter:'محمد يوسف',managerOf:r=>r.review_data?.project_manager,reasonFilter:'رقم العقد غير مسجل'}),['a']);
 assert.deepEqual(ids('أحمد',{matchState:r=>r.review_status==='pending'}),[]);
});
test('financial register searches linked project code, client, department and old or current project label',()=>{
 const ledger={customer:'شركة الأفق',project_name:'مشروع النخيل',contract_no:'00021',department:'سباكة وكهرباء'};
 const project={code:'REH-00012',data:{name:'مشروع الرياض'}};
 for(const term of ['الافق','النخيل','الرياض','000٢١','reh00012','سباكة كهرباء'])assert.ok(ledgerContractMatches(contractSearchTerms(term),ledger,project),term);
 assert.equal(ledgerContractMatches(contractSearchTerms('اسم مجهول'),ledger,project),false);
});
test('search input is distinct from the approval note, and bulk selection derives from filtered rows',()=>{
 const ui=readFileSync(new URL('../app/client-contract-import-review.tsx',import.meta.url),'utf8');
 assert.match(ui,/id="imported-contract-search" type="search"/);
 assert.match(ui,/value=\{query\} onChange=\{e=>setQuery\(e.target.value\)\}/);
 assert.match(ui,/<input className="cf-contract-note" type="text"[^>]*value=\{batchNote\}/);
 assert.match(ui,/const selectableRows=filtered\.flatMap\(g=>g\.entries\)/);
 assert.match(ui,/\{matchedRows\} عقد مطابق/);
});
