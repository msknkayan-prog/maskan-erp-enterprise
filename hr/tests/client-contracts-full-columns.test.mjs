import assert from 'node:assert/strict';
import {test} from 'node:test';
import {zipSync,unzipSync,strToU8,strFromU8} from 'fflate';
import {buildContractsXlsx,parseContractsXlsx,contractColumns,exportContractRows} from '../lib/client-contracts-xlsx.mjs';
const record={company:'شركة تجريبية',contract_no:'0001',customer:'عميل',project_name:'مشروع',project_manager:'مدير',contract_type:'أعمال تكييف',signed_date:'2026-01-01',start_date:'2026-01-02',end_date:'2026-12-31',base_ex_vat:100000,vat_rate:.15,project_progress_percent:.5,department:'التكييف',site_engineer:'مهندس',proposed_project_name:'اسم مقترح',contract_addendum:'ملحق 1',contract_attachment_reference:'https://example.com/contract',proposed_department:'قسم جديد',opening_received:1000,opening_received_date:'2026-01-02',contract_status:'active',maintenance_percent:.5,actual_project_cost:90000};
test('all source columns round trip through the full template',()=>{
 const rows=exportContractRows([record],()=>({paid:1000,all:115000}));
 const parsed=parseContractsXlsx(buildContractsXlsx(rows));assert.deepEqual(parsed.errors,[]);
 assert.equal(parsed.rows[0].project_progress_percent,'0.5');
 for(const key of ['proposed_project_name','department','site_engineer','contract_addendum','contract_attachment_reference','proposed_department','contract_no'])assert.equal(parsed.rows[0][key],record[key]);
 assert.equal(contractColumns.length,46);
});
test('rejects missing dates and receipt cutoff from source data without guessing',()=>{
 const row=contractColumns.map(([k])=>k==='signed_date'||k==='opening_received_date'?'':k==='start_date'?'2026':k==='amount_paid'?'1000':k==='opening_received'?'':k==='vat_rate'?'15':k==='project_progress_percent'?'0.5':record[k]??'');
 const parsed=parseContractsXlsx(buildContractsXlsx([row]));
 assert.ok(parsed.errors.some(x=>x.includes('تاريخ توقيع العقد')));
 assert.ok(parsed.errors.some(x=>x.includes('YYYY-MM-DD')));
 assert.ok(parsed.errors.some(x=>x.includes('تاريخ الرصيد الافتتاحي')));
 assert.equal(parsed.rows[0].opening_received,'1000');
 assert.equal(parsed.rows[0].project_progress_percent,'50');
});

test('derived formulas are not executed; formulas in input columns are rejected',()=>{
 const vals=contractColumns.map(([k])=>k==='vat_rate'?'15':k==='project_progress_percent'?'50%':record[k]??'');
 const archive=unzipSync(buildContractsXlsx([vals])),path='xl/worksheets/sheet1.xml';
 const xml=strFromU8(archive[path]);const replaceCell=(text,ref,formula)=>text.replace(new RegExp('<c r="'+ref+'"[^>]*>[\\s\\S]*?<\\/c>'),'<c r="'+ref+'"><f>'+formula+'</f><v>100</v></c>');
 archive[path]=strToU8(replaceCell(xml,'L2','K2*1.15'));assert.deepEqual(parseContractsXlsx(zipSync(archive)).errors,[]);
 archive[path]=strToU8(replaceCell(xml,'K2','1+1'));assert.ok(parseContractsXlsx(zipSync(archive)).errors.some(x=>x.includes('صيغة')));
});
