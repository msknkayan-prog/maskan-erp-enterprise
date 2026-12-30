import test from 'node:test';
import assert from 'node:assert/strict';
import {employeeStatusLockReason,managerEmployeeStatusPatch,manualEmployeeStatusPayrollReview} from '../lib/manager-employee-status.mjs';
const today='2026-12-20',now=today+'T09:00:00Z',employee={id:'worker',module:'employees',status:'active',data:{employment_status:'active',salary:5000,manager_email:'manager@test.invalid'}};
test('manual status patch preserves salary and stamps actor, date and original status',()=>{const patch=managerEmployeeStatusPatch(employee,'inactive',[],today,'manager@test.invalid',now);assert.equal(patch.employment_status,'inactive');assert.equal(patch.employee_status,'inactive');assert.equal(patch.manager_employment_status_change.from,'active');assert.equal(patch.manager_employment_status_change.effective_date,today);assert.equal('salary' in patch,false);const inactive={...employee,data:{...employee.data,...patch}};assert.equal(manualEmployeeStatusPayrollReview(inactive,[],'2026-12'),true);assert.equal(manualEmployeeStatusPayrollReview(inactive,[],'2027-01'),false);assert.equal(manualEmployeeStatusPayrollReview({...inactive,data:{...inactive.data,employment_status:'active'}},[],'2026-12'),false);});
test('approved decisions cannot be bypassed by manual activation or inactivation',()=>{for(const r of [{module:'work_suspensions',status:'approved',data:{employee_id:'worker',start_date:'2026-12-10'}},{module:'terminations',status:'approved',data:{employee_id:'worker',date:'2026-12-10'}},{module:'leave',status:'approved',data:{employee_id:'worker',start:'2026-12-10',end:'2026-12-30'}}]){assert.ok(employeeStatusLockReason(employee,[r],today));assert.throws(()=>managerEmployeeStatusPatch(employee,'inactive',[r],today,'manager',now));}assert.throws(()=>managerEmployeeStatusPatch(employee,'on_leave',[],today,'manager',now),/طلب الإجازة/);});
test('approved suspension dues take precedence over manual review; completed leave unlocks',()=>{const patch=managerEmployeeStatusPatch(employee,'inactive',[],today,'manager',now),e={...employee,data:{...employee.data,...patch}};assert.equal(manualEmployeeStatusPayrollReview(e,[{module:'work_suspensions',status:'approved',data:{employee_id:'worker',start_date:'2026-12-20',salary_treatment:'through_last_work_day',last_work_day:'2026-12-19'}}],'2026-12'),false);assert.equal(employeeStatusLockReason(employee,[{id:'leave',module:'leave',status:'approved',data:{employee_id:'worker',start:'2026-12-01',end:'2026-12-10',return_record_id:'ret'}}],today),'');});

import {employeeStatusAt,projectEmployeeInactive,inactiveEffectiveDate} from '../lib/employee-inactive-cutoff.mjs';
import {eligibleForPayroll,financeHandoffActive} from '../lib/paid-leave.mjs';
test('late manual inactivation keeps the current payroll eligible and starts next month',()=>{
 const requested='2026-12-30',patch=managerEmployeeStatusPatch(employee,'inactive',[],requested,'manager@test.invalid',requested+'T09:00:00Z');
 assert.equal(patch.employment_status,'active');assert.equal(patch.deferred_inactive.effective_date,'2027-01-01');
 const saved={...employee,data:{...employee.data,...patch}};
 assert.equal(projectEmployeeInactive(saved,'2026-12-31').data.employment_status,'active');
 const projected=projectEmployeeInactive(saved,'2027-01-01');assert.equal(projected.data.employment_status,'inactive');
 assert.equal(employeeStatusAt(projected,'2026-12'),'active');assert.equal(eligibleForPayroll(projected,new Set(),[],'2026-12'),true);assert.equal(eligibleForPayroll(projected,new Set(),[],'2027-01'),false);
 const payroll={id:'pay',status:'draft',data:{employee_id:'worker',month:'2026-12'}};
 assert.equal(financeHandoffActive(payroll,projected,new Set(),[],'2026-12'),true);assert.equal(manualEmployeeStatusPayrollReview(projected,[],'2026-12'),false);
 assert.equal(inactiveEffectiveDate('2026-12-28'),'2026-12-28');assert.equal(inactiveEffectiveDate('2028-02-29'),'2028-03-01');
 assert.equal(managerEmployeeStatusPatch(employee,'inactive',[],'2026-12-28','manager',now).employment_status,'inactive');
 assert.equal(managerEmployeeStatusPatch(projected,'active',[],'2027-01-02','manager',now).deferred_inactive,null);
});
