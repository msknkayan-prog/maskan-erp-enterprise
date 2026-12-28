import test from 'node:test';
import assert from 'node:assert/strict';
import {unifiedContractRows,groupUnifiedContracts,contractReviewNotes,unifiedContractValues,displayCompany} from '../lib/unified-contract-register.mjs';
const base={company:'A',project_name:'مشروع',project_record_ids:['p'],source_file_id:'file',source_version:1,review_revision:1,source_values:{},review_data:{base_ex_vat:'100',vat_rate:'15',opening_received:'0'},review_reasons:[]};
const imports=[
 {...base,id:'r1',source_row:2,review_status:'approved',approved_contract_id:'c1',review_note:'ملاحظة حمراء'},
 {...base,id:'r2',source_row:3,review_status:'linked',approved_contract_id:'c1'},
 {...base,id:'r3',source_row:4,review_status:'pending',source_contract_no:'X'},
 {...base,id:'alias',source_row:5,alias_of_row:4,review_status:'pending'},
 {...base,id:'r4',source_row:6,review_status:'archived'},
 {...base,id:'unavailable',source_row:7,review_status:'approved',approved_contract_id:'not-visible'}
];
const contracts=[{id:'c1',company:'A',contract_no:'C1',project_name:'مشروع',project_record_id:'p',contract_status:'active',base_ex_vat:200,vat_rate:.15,notes:'ملاحظة العقد'},{id:'c2',company:'A',contract_no:'C2',project_name:'مشروع',project_record_id:'p',contract_status:'active'},{id:'c3',company:'B',contract_no:'C3',project_name:'X',project_record_id:'p2',contract_status:'archived'}];
const docs=[{id:'d',contract_id:'c1',document_type:'contract',name:'contract.pdf'},{id:'deleted',contract_id:'c1',deleted_at:'now'}];
const sum=c=>({ex:c.base_ex_vat,all:230,paid:250,remaining:-20,opening:100,newPaid:150,progress:50});
test('unified register shows each real financial contract once, retaining distinct contracts and pending rows',()=>{
 const original=structuredClone({imports,contracts,docs});
 const rows=unifiedContractRows(imports,contracts,docs,sum);
 assert.equal(rows.length,6);const first=rows.find(r=>r.id==='ledger:c1');
 assert.equal(first._sources.length,2);assert.equal(first.import_documents.length,1);
 assert.equal(rows.filter(r=>r.review_status==='pending').length,1);
 assert.equal(rows.find(r=>r.id==='r3').aliases.length,1);
 assert.ok(rows.find(r=>r.id==='ledger:c2'));assert.ok(rows.find(r=>r.id==='ledger:c3').review_status==='archived');
 assert.ok(rows.find(r=>r.id==='unavailable'));assert.deepEqual({imports,contracts,docs},original);
 assert.equal(groupUnifiedContracts(rows).flatMap(g=>g.entries).length,6);
});
test('financial amounts and current notes take priority, source stays review-only',()=>{
 const rows=unifiedContractRows(imports,contracts,docs,sum),first=rows.find(r=>r.id==='ledger:c1');
 const v=unifiedContractValues(first);assert.equal(v.base_ex_vat,200);assert.equal(v.total_inc_vat,230);assert.equal(v.amount_paid,250);assert.equal(v.amount_remaining,-20);
 const notes=contractReviewNotes(first);assert.ok(notes.includes('ملاحظة حمراء'));assert.ok(notes.includes('ملاحظة العقد'));assert.ok(notes.some(x=>x.includes('زيادة التحصيل')));
 const pending=rows.find(r=>r.id==='r3');assert.equal(unifiedContractValues(pending).total_inc_vat,115);assert.ok(contractReviewNotes(pending,{ready:false,reason:'missing'}).includes('missing'));
 assert.equal(displayCompany({...pending,review_data:{executing_company:'B'}}),'B');
});


test('unified Excel report uses a single RTL sheet and red text for review notes, not an approval import',async()=>{
 const {buildContractsXlsx,contractColumns,parseContractsXlsx}=await import('../lib/client-contracts-xlsx.mjs');
 const {unzipSync,strFromU8}=await import('fflate');
 const a=contractColumns.map(()=>''),bytes=buildContractsXlsx([[...a,'مسودة محفوظة','ملاحظة للمراجعة','ملف.pdf']],false,true);
 const archive=unzipSync(bytes),sheet=strFromU8(archive['xl/worksheets/sheet1.xml']),styles=strFromU8(archive['xl/styles.xml']);
 assert.ok(sheet.includes('rightToLeft="1"'));assert.ok(sheet.includes('حالة المراجعة'));assert.match(sheet,/s="2"><is><t xml:space="preserve">ملاحظة للمراجعة/);
 assert.ok(styles.includes('FFA61B1B'));assert.throws(()=>parseContractsXlsx(bytes),/تقرير السجل الموحد/);
});
