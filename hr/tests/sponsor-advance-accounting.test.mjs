import test from 'node:test';
import assert from 'node:assert/strict';
import {sponsorshipAdvancePatch,sponsorshipAdvanceCompany,advanceBalanceOwner,advanceBelongsTo,advanceRepaymentCompany,advanceCostAllocation,advanceCostAllocationPatch,calculatePayrollAdvances,bankAfterAdvance} from '../lib/payroll-advance-schedule.mjs';
import {payrollAdvanceAccounting} from '../lib/employee-finance-detail.mjs';
const employee={id:'e1',company:'شركة البلد المتحدة',data:{sponsorship:'yes',sponsor_company:'شركة البلد المتحدة',working_company:'مسكن الكيان'}};
const issue={id:'l1',module:'advances',company:'مسكن الكيان',status:'paid',data:{employee_id:'e1',project_id:'working-only',amount:10000,monthly_deduction:500,installments:20,first_month:'2026-11',paid_at:'2026-11-01',advance_receipt_amount:10000,payment_reference:'original'}};
const route=(loan=issue,emp=employee)=>sponsorshipAdvancePatch(loan,emp,'2026-12','SPONSOR-TEST','finance','2026-12-23');
const transferred={...issue,data:{...issue.data,...route()}};
const row={id:'pay1',data:{employee_id:'e1',month:'2026-12',advance_allocations:[{advance_id:issue.id,amount:500}],advance_deduction:500,bank_amount:2702,cash_amount:5798,net:8500}};
test('cash advance uses the confirmed sponsor, immutable original issue, and same employee',()=>{
 assert.equal(advanceBelongsTo(transferred,employee),true);
 assert.equal(transferred.company,issue.company);
 assert.equal(transferred.data.advance_receipt_amount,10000);
 assert.equal(transferred.data.payment_reference,'original');
 assert.deepEqual(advanceBalanceOwner(transferred),{company:employee.company,employee_id:employee.id});
 assert.equal(advanceRepaymentCompany(transferred,employee.id,'2026-11'),issue.company);
 assert.equal(advanceRepaymentCompany(transferred,employee.id,'2026-12'),employee.company);
 assert.equal(advanceRepaymentCompany(transferred,employee.id,'2027-01'),employee.company);
 assert.deepEqual(calculatePayrollAdvances({loans:[transferred],sums:new Map([[issue.id,300000]])},employee.id,'2026-12'),[{advance_id:issue.id,amount:500}]);
 assert.equal(bankAfterAdvance(2702,8500,500),2702);
});
test('external, unknown, mismatched, already transferred or explicit bank loans are not rerouted',()=>{
 for(const sponsorship of ['no','unknown'])assert.equal(route(issue,{...employee,data:{...employee.data,sponsorship}}),null);
 assert.equal(route(issue,{...employee,data:{...employee.data,sponsor_company:'رياح الاعمار'}}),null);
 assert.equal(route(issue,{...employee,id:'another'}),null);
 assert.equal(route({...issue,data:{...issue.data,advance_payment_method:'bank'}}),null);
 assert.equal(route(transferred),null);
});
test('sponsor already issued the loan: no fictitious balance transfer, working company project is not assigned',()=>{
 const same={...issue,company:employee.company},patch=route(same,employee),loan={...same,data:{...same.data,...patch}};
 assert.equal(patch.advance_balance_transfer,undefined);
 assert.equal(sponsorshipAdvanceCompany(loan),employee.company);
 assert.equal(advanceCostAllocation(loan).project_id,'');
});
test('migrated sponsor transfer without new metadata receives sponsor cost attribution, not a foreign project',()=>{
 const loan={...transferred,data:{...transferred.data,advance_sponsor_accounting:undefined}};
 assert.equal(advanceCostAllocation(loan).company,employee.company);
 assert.equal(advanceCostAllocation(loan).project_id,'');
 const project={id:'sponsor-project',module:'projects',company:employee.company,data:{name:'Sponsor project'}};
 const corrected={...loan,data:advanceCostAllocationPatch(loan,project,employee.company,'reason','ref','user','2026-12-23',()=>true).data};
 assert.equal(advanceCostAllocation(corrected).project_id,project.id);
 assert.throws(()=>advanceCostAllocationPatch(loan,{...project,company:issue.company},issue.company,'reason','ref','user','2026-12-23',()=>true));
});
test('open salary accounting follows sponsor posting, but historical paid details follow actual receipt and never recalculate payout',()=>{
 const loan={row:transferred,cost:advanceCostAllocation(transferred),receipts:[]};
 const original=JSON.stringify(row);
 assert.deepEqual(payrollAdvanceAccounting({row,batch:{status:'draft'}},[loan]).map(a=>[a.company,a.amount]),[[employee.company,50000]]);
 assert.equal(JSON.stringify(row),original);
 const old={...row,data:{...row.data,month:'2026-11',paid_at:'2026-11-30'}};
 const receipt={id:'r1',company:issue.company,data:{_payroll_row_id:row.id,amount:500}};
 assert.equal(payrollAdvanceAccounting({row:old,batch:{status:'paid'}},[{...loan,receipts:[receipt]}])[0].company,issue.company);
 assert.equal(payrollAdvanceAccounting({row:old,batch:{status:'paid'}},[loan])[0].company,'');
});
