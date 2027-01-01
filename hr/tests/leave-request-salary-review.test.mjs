import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {leaveRequestSalaryReview,salaryReviewPreview,salaryReviewKey} from '../lib/leave-request-salary-review.mjs';
import {unifiedDuesExport} from '../lib/unified-leave-dues.mjs';
const leave={id:'L',revision:3,module:'leave',status:'approved',data:{employee_snapshot:{salary:6000}},leave_dues_eligibility:{paid:10,payable_wage_days:7}};
const employee={data:{salary:9000}};
const due={id:'D',revision:5,module:'leave_dues',status:'draft',data:{salary_basis:7000,days:7,travel_amount:1800,other_amount:100,deductions:50,net:3483}};
const review=(l=leave,d=null,e=employee,canEdit=true)=>leaveRequestSalaryReview({leave:l,due:d,employee:e,canEdit});
test('approved leave uses request salary and authoritative eligible days, without mutating records',()=>{
 const before=JSON.stringify({leave,employee});
 const r=review();assert.equal(r.basis,6000);assert.equal(r.days,7);assert.equal(r.editable,true);
 assert.deepEqual(salaryReviewPreview(r,'6000'),{wages:1400,net:1400});
 assert.deepEqual(salaryReviewPreview(r,'7000'),{wages:1633.33,net:1633});
 assert.equal(JSON.stringify({leave,employee}),before);
 assert.equal(review({...leave,data:{...leave.data,leave_salary_basis:5000}}).basis,5000);
 assert.equal(review({...leave,data:{}}).basis,9000);
});
test('draft or returned ordinary statement recalculates with existing extras and deductions',()=>{
 const r=review(leave,due);assert.equal(r.basis,7000);
 assert.deepEqual(salaryReviewPreview(r,6000),{wages:1400,net:3250});
 const returned={...due,status:'returned',data:{...due.data,dues_approval:{finance_return_reason:'review'}}};
 assert.equal(review(leave,returned).editable,true);
 assert.notEqual(salaryReviewKey(leave,due),salaryReviewKey(leave,{...due,revision:6}));
});
test('no edits for forwarded or paid statements, unauthorized users, or annual and ticket settlements',()=>{
 for(const status of ['finance','approved','finance_approved','paid'])assert.equal(review(leave,{...due,status}).editable,false);
 for(const data of [{...due.data,paid_at:'2026-12-31'},{...due.data,dues_approval:{finance_notified_at:'2026-12-31'}},{...due.data,annual_claim_no:'CLAIM'},{...due.data,source:'balance_settlement'}])assert.equal(review(leave,{...due,data}).editable,false);
 assert.equal(review(leave,null,employee,false).editable,false);
 assert.equal(salaryReviewPreview(review(leave,{...due,status:'paid'}),8000),null);
});
test('zero, unverified or payroll-covered payable days never produce a new preview; invalid salaries are rejected',()=>{
 for(const eligibility of [{paid:0},{paid:null},{paid:5,payable_wage_days:0},{paid:5,payroll_review_required:true}])assert.equal(review({...leave,leave_dues_eligibility:eligibility}).editable,false);
 for(const invalid of ['',null,-100,0,'abc',1e10,1.001])assert.equal(salaryReviewPreview(review(),invalid),null);
 assert.equal(salaryReviewPreview(review(leave,{...due,data:{...due.data,deductions:99999}}),6000),null);
});
test('exports retain saved monetary values rather than unsaved salary previews',()=>{
 const table=unifiedDuesExport([{entries:[{year:'2027-01-01',salaryBasis:7000,salarySource:'saved',net:3483,salaryReview:{preview:{net:3250}}}]}]);
 assert.equal(table[1][9],3483);assert.equal(table[1][13],7000);assert.equal(table[1][14],'saved');
});
test('unified register wires preview into existing statement editor without creating a new workflow',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8'),component=readFileSync(new URL('../app/unified-leave-dues.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('openLeavePreparation(item,salaryOverride)'));
 assert.ok(ui.includes('openLeaveFinanceRecord(item.dues,item.leave,salaryBasisOverride)'));
 assert.ok(ui.includes('parentId:parent.id,salary_basis:salaryBasisOverride'));
 assert.ok(ui.includes('salaryReviewPreview(review,value)'));
 assert.ok(component.includes('راتب الاحتساب (ر.س)'));
 assert.ok(component.includes('صافي متوقع'));
 assert.ok(component.includes('onChange={ev=>r.onChange(ev.target.value)}/'));
 assert.equal((component.match(/<col className=/g)||[]).length,7);
});

import {annualReviewWageEstimate,unifiedDuesTakenDays,unifiedDuesPayableDays} from '../lib/unified-leave-dues.mjs';
test('taken days for documentary reconciliation are never labeled or exported as fresh payable days',()=>{
 const row={kind:'reconciliation',takenDays:22,days:null,verifiedWages:null,duesState:'أيام مأخوذة — تحتاج توثيق الصرف'};
 assert.equal(unifiedDuesTakenDays(row),22);assert.equal(unifiedDuesPayableDays(row),null);
 const saved=unifiedDuesExport([{entries:[row]}]);assert.equal(saved[1][7],'');assert.equal(saved[1][15],22);assert.equal(saved[1][9],'');
 const statement={kind:'statement',days:21,net:3900};assert.equal(unifiedDuesTakenDays(statement),null);assert.equal(unifiedDuesPayableDays(statement),21);
 assert.equal(unifiedDuesExport([{entries:[statement]}])[1][9],3900);
});
test('annual wage estimate uses monthly historical wages only, does not manufacture an amount for missing months or unused balance',()=>{
 const candidates=[{lines:[{month:'2026-05',days:10,salary_reference:3000},{month:'2026-06',days:11,salary_reference:4500}]}];
 const before=structuredClone(candidates);assert.deepEqual(annualReviewWageEstimate(candidates),{days:21,months:['2026-05','2026-06'],missingMonths:[],wages:2650});
 assert.deepEqual(candidates,before);
 assert.equal(annualReviewWageEstimate([{lines:[{month:'2026-05',days:21,salary_reference:null}]}]).wages,null);
 assert.deepEqual(annualReviewWageEstimate([{lines:[{month:'2026-05',days:21,salary_reference:null}]}]).missingMonths,['2026-05']);
 assert.equal(annualReviewWageEstimate([]).wages,null);
 assert.equal(annualReviewWageEstimate([{lines:[{month:'2026-05',days:21,salary_reference:null}],draft:{data:{annual_claim_lines:[{month:'2026-05',days:21,salary:3000}]}}}]).wages,2100);
});
