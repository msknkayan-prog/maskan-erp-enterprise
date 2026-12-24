import test from 'node:test';
import assert from 'node:assert/strict';
import {financeWhatsAppConfig,financeWhatsAppSummary,financeWhatsAppSubmit,financeWhatsAppAccepted} from '../lib/finance-whatsapp.mjs';
const settings={ENABLED:'true',RECIPIENT_CONSENT:'true',TOKEN:'synthetic',PHONE_NUMBER_ID:'12345678',GRAPH_VERSION:'v27.0',TEMPLATE:'finance_payroll_approved',LANGUAGE:'ar',EXECUTIVE_PHONE:'966500000001',PROJECTS_PHONE:'00966500000002'};
const config=(over={})=>financeWhatsAppConfig(k=>({...settings,...over})[k.replace('MASKAN_FINANCE_WA_','')]);
test('disabled, incomplete, duplicate recipients and missing consent fail closed',()=>{assert.equal(config({ENABLED:'false'}).status,'disabled');for(const over of [{TOKEN:''},{RECIPIENT_CONSENT:'false'},{PROJECTS_PHONE:'966500000001'},{GRAPH_VERSION:'https://evil.invalid'}])assert.equal(config(over).ready,false);assert.equal(config().ready,true);});
test('aggregate contains only company totals; no employee names or account details',()=>{const text=financeWhatsAppSummary([{company:'Company A',data:{net:250,bank_amount:100,cash_amount:150,employee_name:'PRIVATE NAME',iban:'PRIVATE IBAN'}},{company:'Company A',data:{net:50,bank_amount:20,cash_amount:30}}]);assert.match(text,/300/);assert.match(text,/120/);assert.match(text,/180/);assert.doesNotMatch(text,/PRIVATE/);});
test('two template requests only and no provider call when disabled',async()=>{const calls=[];const fetcher=async(url,opts)=>{calls.push([url,JSON.parse(opts.body)]);return {ok:true,status:200,json:async()=>({messages:[{id:'wamid.test'+calls.length}]})}};const result=await financeWhatsAppSubmit(config(),'2026-12','company totals',fetcher);assert.equal(calls.length,2);assert.equal(calls[0][1].template.components[0].parameters[0].text,'2026-12');assert.equal(financeWhatsAppAccepted(result),true);await assert.rejects(financeWhatsAppSubmit(config({ENABLED:'false'}),'2026-12','test',fetcher));assert.equal(calls.length,2);});
test('partial provider response never qualifies as accepted; no auto retry',async()=>{let n=0;const results=await financeWhatsAppSubmit(config(),'2026-12','test',async()=>{n++;return n===1?{ok:true,status:200,json:async()=>({messages:[{id:'wamid.ok'}]})}:{ok:false,status:500,json:async()=>({})}});assert.equal(n,2);assert.equal(financeWhatsAppAccepted(results),false);});

import {financeNoticePath,financeNoticeUrl,appendFinanceNoticeLink} from '../lib/finance-notice-link.mjs';
test('month link uses official portal, contains no amount and survives safe login redirects',()=>{assert.equal(financeNoticePath(null,'2026-12'),'/?payroll_month=2026-12');assert.equal(financeNoticePath('batch-123','2026-12'),'/?payroll_batch=batch-123');assert.equal(financeNoticePath(null,'https://evil.invalid'),'/');assert.equal(financeNoticeUrl('2026-13'),'');assert.match(appendFinanceNoticeLink('إجمالي 300','2026-12'),/https:\/\/maskan-hr-cloud\.vercel\.app\/\?payroll_month=2026-12/);});
test('optional approved link template adds only validated month suffix, never an arbitrary URL',async()=>{const calls=[];const cfg=config({LINK_TEMPLATE:'finance_payroll_approved_link'});await financeWhatsAppSubmit(cfg,'2026-12','aggregate',async(url,opts)=>{calls.push(JSON.parse(opts.body));return {ok:true,status:200,json:async()=>({messages:[{id:'wamid.test'}]})};});assert.equal(calls.length,2);assert.equal(calls[0].template.name,'finance_payroll_approved_link');assert.deepEqual(calls[0].template.components[1],{type:'button',sub_type:'url',index:'0',parameters:[{type:'text',text:'2026-12'}]});await assert.rejects(financeWhatsAppSubmit(cfg,'https://evil.invalid','aggregate',()=>{throw Error('must not call');}));assert.equal(config({LINK_TEMPLATE:'bad url'}).ready,false);});

import {financeWhatsAppPdf,aggregateFinancePdfRows} from '../lib/finance-whatsapp-pdf.mjs';
const pdfRows=[{company:'مسكن الكيان',data:{bank_amount:200,cash_amount:50,net:250,employee_name:'PRIVATE-NAME',iban:'PRIVATE-IBAN'}},{company:'رياح الاعمار',data:{bank_amount:125,cash_amount:25,net:150}}];
test('PDF includes exact aggregate, valid PDF framing, no employee names or IBAN, rejects unknown company and mismatched split',async()=>{
 assert.deepEqual(aggregateFinancePdfRows(pdfRows).total,{bank:32500,cash:7500,net:40000});
 const pdf=new TextDecoder().decode(await financeWhatsAppPdf(pdfRows,'2026-12'));
 assert.match(pdf,/^%PDF-1\.4/);assert.match(pdf,/400\.00/);assert.match(pdf,/325\.00/);assert.doesNotMatch(pdf,/PRIVATE-NAME|PRIVATE-IBAN/);
 const xref=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(xref,xref+4),'xref');
 assert.throws(()=>aggregateFinancePdfRows([{company:'unknown',data:{bank_amount:1,cash_amount:1,net:2}}]));
 assert.throws(()=>aggregateFinancePdfRows([{company:'مسكن الكيان',data:{bank_amount:1,cash_amount:1,net:3}}]));
});
test('document mode uploads one PDF then sends two templates with document header and URL button',async()=>{
 const cfg=config({DOCUMENT_TEMPLATE:'finance_payroll_approved_pdf'}),pdf=await financeWhatsAppPdf(pdfRows,'2026-12'),calls=[];
 const out=await financeWhatsAppSubmit(cfg,'2026-12','aggregate',async(url,opts)=>{
  calls.push([url,opts]);if(url.endsWith('/media')){assert.equal(opts.body.get('messaging_product'),'whatsapp');assert.equal(opts.body.get('file').type,'application/pdf');assert.equal(opts.body.get('file').size,pdf.length);return {ok:true,status:200,json:async()=>({id:'123456789'})};}
  const message=JSON.parse(opts.body);assert.equal(message.template.name,'finance_payroll_approved_pdf');assert.deepEqual(message.template.components[0],{type:'header',parameters:[{type:'document',document:{id:'123456789',filename:'Maskan-HR-2026-12.pdf'}}]});assert.equal(message.template.components[2].sub_type,'url');return {ok:true,status:200,json:async()=>({messages:[{id:'wamid.test'+calls.length}]})};
 },pdf);
 assert.equal(calls.length,3);assert.equal(financeWhatsAppAccepted(out),true);
});
test('failed media upload prevents all message sends, and missing attachment fails closed',async()=>{
 const cfg=config({DOCUMENT_TEMPLATE:'finance_payroll_approved_pdf'}),pdf=await financeWhatsAppPdf(pdfRows,'2026-12');let count=0;
 const f=async(url)=>{count++;assert.match(url,/\/media$/);return {ok:false,status:500,json:async()=>({})}};
 assert.equal(financeWhatsAppAccepted(await financeWhatsAppSubmit(cfg,'2026-12','summary',f,pdf)),false);assert.equal(count,1);
 assert.equal(financeWhatsAppAccepted(await financeWhatsAppSubmit(cfg,'2026-12','summary',f,null)),false);assert.equal(count,1);
});

test('additional private contact joins the existing two recipients; three accepted IDs required, invalid or duplicate contacts fail closed',async()=>{
 const cfg=financeWhatsAppConfig(k=>settings[k.replace('MASKAN_FINANCE_WA_','')],'966500000003');assert.equal(cfg.ready,true);assert.equal(cfg.recipients.length,3);
 const roles=cfg.recipients.map(r=>r.role),calls=[];const result=await financeWhatsAppSubmit(cfg,'2026-12','test aggregate',async(url,opts)=>{calls.push(JSON.parse(opts.body).to);return {ok:true,status:200,json:async()=>({messages:[{id:'wamid.fake'+calls.length}]})};});
 assert.equal(calls.length,3);assert.equal(financeWhatsAppAccepted(result,roles),true);assert.equal(financeWhatsAppAccepted(result.slice(0,2),roles),false);assert.equal(financeWhatsAppConfig(k=>settings[k.replace('MASKAN_FINANCE_WA_','')],'966500000001').ready,false);assert.equal(financeWhatsAppConfig(k=>settings[k.replace('MASKAN_FINANCE_WA_','')],'invalid').ready,false);
});

test('private configured fallback contacts populate all three numbers while existing official environment settings take precedence',()=>{const get=k=>({...settings,EXECUTIVE_PHONE:'',PROJECTS_PHONE:''})[k.replace('MASKAN_FINANCE_WA_','')];const cfg=financeWhatsAppConfig(get,'966500000003',{EXECUTIVE_PHONE:'966500000001',PROJECTS_PHONE:'966500000002'});assert.equal(cfg.ready,true);assert.deepEqual(cfg.recipients.map(r=>r.phone),['966500000001','966500000002','966500000003']);assert.equal(financeWhatsAppConfig(k=>settings[k.replace('MASKAN_FINANCE_WA_','')],'966500000003',{EXECUTIVE_PHONE:'966500000004'}).recipients[0].phone,'966500000001');});

import {financeRecipientSettings,financeRecipientVersion} from '../lib/finance-whatsapp.mjs';
test('saved names and normalized phones override legacy environment values without duplicate recipients',async()=>{
 const roles=['executive','projects_director','additional_recipient'];
 const contacts=financeRecipientSettings(roles.map((role,i)=>({role,name:'مستلم '+i,phone:['٠٥٠٠٠٠٠٠٠١','+966 50 000 0002','00966500000003'][i]})),roles);
 assert.deepEqual(contacts.map(r=>r.phone),['966500000001','966500000002','966500000003']);
 assert.equal((await financeRecipientVersion(contacts)).length,64);
 assert.notEqual(await financeRecipientVersion(contacts),await financeRecipientVersion(contacts.map((c,i)=>i===0?{...c,name:'اسم جديد'}:c)));
 assert.throws(()=>financeRecipientSettings(contacts.map((c,i)=>i===1?{...c,phone:contacts[0].phone}:c),roles));
 assert.throws(()=>financeRecipientSettings(contacts.slice(0,2),roles));
 const changed=contacts.map((c,i)=>i===0?{...c,phone:'966500000004'}:c);
 const cfg=financeWhatsAppConfig(k=>settings[k.replace('MASKAN_FINANCE_WA_','')],'966500000003',{},changed);assert.equal(cfg.ready,true);assert.deepEqual(cfg.recipients,changed);
 const calls=[];await financeWhatsAppSubmit(cfg,'2026-12','test',async(url,opts)=>{calls.push(JSON.parse(opts.body).to);return {ok:true,status:200,json:async()=>({messages:[{id:'fake'}]})};});
 assert.deepEqual(calls,changed.map(c=>c.phone));
});

import {financeNoticeSponsorCompany,financeNoticeSponsorRows} from '../lib/finance-disbursement.mjs';
import {financeApprovalMessage} from '../lib/finance-review.mjs';
test('manual preview, automatic WhatsApp and PDF all aggregate by sponsorship, not payer or work company',async()=>{
 const payroll=[
  {id:'a',revision:2,company:'مسكن الكيان',status:'draft',data:{employee_id:'e1',source_company:'مسكن الكيان',working_company:'مسكن الكيان',bank_amount:1000,cash_amount:500,net:1500,individual_finance_approved_at:'now',individual_finance_approved_revision:2}},
  {id:'b',revision:2,company:'رياح الاعمار',status:'draft',data:{employee_id:'e2',source_company:'شركة احواض الطاقة',bank_amount:200,cash_amount:300,net:500,individual_finance_approved_at:'now',individual_finance_approved_revision:2}},
  {id:'c',revision:2,company:'مسكن الكيان',status:'draft',data:{employee_id:'e3',source_company:'شركة احواض الطاقة',bank_amount:700,cash_amount:300,net:1000,individual_finance_approved_at:'now',individual_finance_approved_revision:2}}
 ];
 const master=new Map([['e1',{id:'e1',company:'مسكن الكيان',data:{sponsor_company:'شركة احواض الطاقة',working_company:'مسكن الكيان'}}],['e2',{id:'e2',company:'شركة احواض الطاقة',data:{working_company:'رياح الاعمار'}}]]);
 const projected=financeNoticeSponsorRows(payroll,r=>master.get(r.data.employee_id));
 assert.deepEqual(projected.map(r=>r.company),Array(3).fill('شركة احواض الطاقة'));
 assert.deepEqual(payroll.map(r=>r.company),['مسكن الكيان','رياح الاعمار','مسكن الكيان']);
 assert.deepEqual(projected.map(r=>r.revision),[2,2,2]);
 assert.match(financeApprovalMessage(projected,'2026-12',s=>s),/🟪 \*شركة احواض الطاقة \(3 موظف\)\*\nتحويل: 1,900 \| كاش: 1,100\nالصافي: \*3,000 ر.س\*/);
 assert.doesNotMatch(financeApprovalMessage(projected,'2026-12',s=>s),/مسكن الكيان|رياح الاعمار/);
 assert.match(financeWhatsAppSummary(projected),/شركة احواض الطاقة — تحويل 1,900، كاش 1,100، إجمالي 3,000/);
 assert.deepEqual(aggregateFinancePdfRows(projected).groups,[{name:'شركة احواض الطاقة',bank:190000,cash:110000,net:300000}]);
 assert.match(new TextDecoder().decode(await financeWhatsAppPdf(projected,'2026-12')),/3,000\.00/);
 assert.equal(financeNoticeSponsorCompany({company:'مسكن الكيان',data:{employee_id:'x'}},null),'');
 assert.throws(()=>financeNoticeSponsorRows([{company:'مسكن الكيان',data:{employee_id:'x'}}],()=>null),/الشركة الكفيلة/);
});

import {financeDetailedNoticePdf,financePdfBase64} from '../lib/finance-detailed-notice-pdf.mjs';
test('detailed PDF builds multi-page sponsor statements from authorized rows; no bank account fields',async()=>{
 const rows=Array.from({length:37},(_,i)=>({id:'p'+i,company:i<35?'مسكن الكيان':'رياح الاعمار',data:{employee_name:'محمد عبد الرحمن',employee_number:String(100+i),salary:6000,advance_deduction:500,bank_amount:3500,cash_amount:2000,net:5500,iban:'PRIVATE_IBAN'}}));
 const bytes=await financeDetailedNoticePdf(rows,'2026-12'),pdf=new TextDecoder().decode(bytes);
 assert.match(pdf,/^%PDF-1\.4/);assert.match(pdf,/\/Type \/Pages.*\/Count 5/);assert.doesNotMatch(pdf,/PRIVATE_IBAN/);
 assert.equal(Buffer.from(financePdfBase64(bytes),'base64').length,bytes.length);
 await assert.rejects(financeDetailedNoticePdf([...rows,rows[0]],'2026-12'),/مكرر/);
 await assert.rejects(financeDetailedNoticePdf([{...rows[0],data:{...rows[0].data,net:1}}],'2026-12'));
});
