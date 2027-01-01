import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canFinanceEditLeaveDues,calculateFinanceLeaveDuesEdit,initialFinanceLeaveDuesEdit} from '../lib/finance-leave-dues-edit.mjs';
const row=(data={},status='finance')=>({id:'same-statement',module:'leave_dues',status,revision:7,data:{leave_id:'leave-1',employee_id:'emp-1',document_no:'LDU-2027-00001',days:6,salary_basis:6000,travel_amount:0,ticket_count:0,ticket_years:[],other_amount:0,deductions:0,net:1200,...data}});
test('only assigned finance may edit unpaid routed statements, including approved but unpaid',()=>{
 for(const state of ['finance','approved','finance_approved'])assert.equal(canFinanceEditLeaveDues(row({},state),true),true);
 for(const state of ['draft','returned','projects_director','paid','cancelled'])assert.equal(canFinanceEditLeaveDues(row({},state),true),false);
 assert.equal(canFinanceEditLeaveDues(row(),false),false);
 for(const flag of ['paid_at','payment_reference','payment_receipt','_deleted','_archived','awaiting_leave_approval'])assert.equal(canFinanceEditLeaveDues(row({[flag]:true}),true),false);
});
test('historic ticket-only financial edit recalculates the original statement without opening new entitlement',()=>{
 const r=row({source:'balance_settlement',days:0,salary_basis:0,travel_amount:1800,ticket_count:1,ticket_years:['2023-04-01'],settlement_year:'2023-04-01',net:1800},'finance');
 const before=structuredClone(r),calc=calculateFinanceLeaveDuesEdit(r,{travel_amount:'1950.45',ticket_description:'تصحيح قيمة التذكرة'},'مراجعة الفاتورة');
 assert.deepEqual(r,before);assert.equal(calc.patch.net,1950);assert.equal(calc.patch.entitlement_rounding.net_before,1950.45);
 assert.equal(calc.patch.ticket_count,1);
 for(const key of ['days','employee_id','leave_id','settlement_year','ticket_years','document_no','status'])assert.equal(Object.hasOwn(calc.patch,key),false);
 assert.throws(()=>calculateFinanceLeaveDuesEdit(r,{days:20},'تصحيح الرصيد'));
 assert.throws(()=>calculateFinanceLeaveDuesEdit(r,{other_amount:900},'إضافة'));
 assert.throws(()=>calculateFinanceLeaveDuesEdit(r,{travel_amount:0,ticket_description:''},'تصحيح التذكرة'));
 assert.throws(()=>calculateFinanceLeaveDuesEdit({...r,status:'paid'},{travel_amount:2100},'تصحيح'));
});
test('ordinary statement amount is recalculated from same eligible days and documented adjustments',()=>{
 const r=row({ticket_count:1,ticket_years:['2024-04-01'],travel_amount:1800});
 const input={...initialFinanceLeaveDuesEdit(r.data),salary_basis:'7500',travel_amount:'2000',other_amount:'100',other_description:'إضافة موثقة',deductions:'50',deduction_reason:'خصم موثق'};
 const out=calculateFinanceLeaveDuesEdit(r,input,'مراجعة الحساب');
 assert.equal(out.patch.net,3550);assert.equal(out.patch.salary_basis,7500);
 assert.throws(()=>calculateFinanceLeaveDuesEdit(r,{...input,deductions:999999},'تصحيح المبلغ'));
 assert.throws(()=>calculateFinanceLeaveDuesEdit(r,{...input,net:0},'تصحيح المبلغ'));
 assert.throws(()=>calculateFinanceLeaveDuesEdit(r,{...input,ticket_count:2},'تصحيح المبلغ'));
 assert.throws(()=>calculateFinanceLeaveDuesEdit(r,{...input},''));
 assert.throws(()=>calculateFinanceLeaveDuesEdit(row(),{travel_amount:300},'تذكرة جديدة'));
});
test('annual claims preserve months and days and recalculate verified historical wages',()=>{
 const r=row({days:5,annual_claim_no:'A-1',annual_claim_year:'2023-04-01',annual_claim_lines:[{month:'2022-09',days:2,salary:6000},{month:'2022-10',days:3,salary:7000}],net:1100});
 const out=calculateFinanceLeaveDuesEdit(r,{monthly_salaries:{'2022-09':'7500','2022-10':'9000'}},'تصحيح الرواتب التاريخية');
 assert.equal(out.patch.net,1400);assert.equal(out.patch.annual_claim_wages,1400);assert.deepEqual(out.patch.annual_claim_lines.map(l=>l.days),[2,3]);
 assert.throws(()=>calculateFinanceLeaveDuesEdit(r,{monthly_salaries:{'2022-09':7500,'2022-11':9000}},'تغيير الشهر'));
 assert.throws(()=>calculateFinanceLeaveDuesEdit(r,{deductions:1},'خصم غير مسموح'));
});
test('server uses existing revision-checked workflow, clears approval on finance edit, and writes audit; UI exposes dedicated action',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8'),ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const body=erp.slice(erp.indexOf("if(body.action==='leave_dues_workflow'){"),erp.indexOf("if(body.action==='return_rejected_leave_to_manager')"));
 assert.match(body,/canFinanceEditLeaveDues\(\{\.\.\.old,data:details\},isAssignedFinance\)/);
 assert.match(body,/decision==='finance_edit'&&isAssignedFinance\)next='finance'/);
 assert.match(body,/decision==='finance_edit'\)details\.dues_approval=\{\.\.\.tracking,finance_at:null,finance_by:null,finance_name:null/);
 assert.match(body,/WHERE id=\? AND revision=\? AND status=\?/);
 assert.match(body,/finance_edit:financeEditAudit/);
 assert.match(body,/validateAnnualClaimDues/);
 assert.match(ui,/decision:'finance_edit',changes,note/);
 assert.match(ui,/canEditFinanceDues\(r\)/);
});
