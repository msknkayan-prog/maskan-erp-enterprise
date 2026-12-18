import {isEmployeeAllocationEligible} from './employee-manager-scope.mjs';

// A dashboard is a current-workforce indicator, not a payroll eligibility or payment report.
// An employee may be owed wages while on leave or suspended; those amounts remain in payroll.
export function dashboardActiveEmployeeIds(records,today) {
 const candidates=records.filter(r=>r.module==='employees'&&r.in_manager_register!==false&&r.dashboard_active!==false);
 return new Set(candidates.filter(r=>isEmployeeAllocationEligible(r,records,today)).map(r=>r.id));
}

const flag=v=>v===true||v===1||v==='true'||v==='1';
export function dashboardActivePayrollRows(records,batches,month,activeIds) {
 const batchIds=new Set(batches.filter(b=>b.module==='payroll_batches'&&b.data?.month===month&&!flag(b.data?._deleted)&&!flag(b.data?._archived)).map(b=>b.id));
 return records.filter(r=>r.module==='payroll'&&r.data?.month===month&&batchIds.has(r.data?.batch_id)&&
   r.in_manager_register!==false&&!flag(r.data?.excluded)&&!flag(r.data?._excluded)&&!flag(r.data?._deleted)&&!flag(r.data?._archived)&&activeIds.has(r.data?.employee_id));
}
