import {iqamaAlert} from './iqama-expiry.mjs';
import {leaveNextDate} from './modules.mjs';
import {returnToWorkRegister} from './return-to-work.mjs';

export const workspaceTerms = {
  overview:'HR Dashboard', performance_reviews:'Performance Reviews', employees:'Employee Directory', leave:'Leave Requests',
  returns:'Return to Work', advances:'Salary Advances', resignations:'Resignations',
  payroll:'Payroll', payroll_batches:'Payroll Batches', pending_requests:'Pending Requests',
  leave_dues:'Leave Entitlements', projects:'Projects & Cost Centers', settlements:'Final Settlements',
  general_delegation:'Delegation of Authority', members:'Access Management', audit:'Audit Trail',
  work_suspensions:'Work Suspensions', client_finance:'Contracts & Receivables'
};

export const fieldTerms = {
  employees:{department:'Department',job:'Job Title',manager:'Line Manager'},
  leave:{leave_type:'Leave Type'},
  advances:{amount:'Advance Amount',installments:'Number of Installments'},
  resignations:{last_day:'Proposed Last Working Day'}
};

export function insuranceRenewals(employees, today) {
  return employees.filter(row=>row.module==='employees' && row.in_manager_register!==false && !row.data?._archived && !row.data?._deleted &&
    !['inactive','غير نشط'].includes(row.data?.employment_status||row.data?.employee_status))
    .map(row=>({row,date:row.data?.health_insurance_expiry,days:iqamaAlert(row.data?.health_insurance_expiry,today).days}))
    .filter(item=>item.days<=30)
    .sort((a,b)=>a.days-b.days || String(a.row.id).localeCompare(String(b.row.id)));
}

export function upcomingReturns(records, today) {
  const current=records.filter(row=>!row.data?._archived && !row.data?._deleted);
  return returnToWorkRegister(current).filter(({leave,returnRecord,completed})=>!completed && (returnRecord || !leave.data.return_record_id) && leave.data.return_status!=='completed')
    .map(({leave,returnRecord})=>{
      const date=leave.data.expected_return || leaveNextDate(leave.data.end);
      const days=iqamaAlert(date,today).days;
      const canRegister=days<=0 && Boolean(leave.data.start && leave.data.start<=today)
        && !returnRecord && !leave.data.return_record_id && !leave.data.actual_return;
      return {row:leave,date,days,canRegister};
    })
    .filter(item=>item.days<=7)
    .sort((a,b)=>a.days-b.days || String(a.row.id).localeCompare(String(b.row.id)));
}

// A container can remain a draft while all payable lines have been individually handed off.
export function payrollBatchNeedsAction(batch,items,isEligible){
 const open=['draft','manager_review','projects_review'].includes(batch?.status);
 return items.some(row=>{const d=row?.data||{};return !d.excluded&&!d._deleted&&!d._archived&&!d.paid_at&&row.status!=='paid'&&isEligible(row,batch)&&(!open||!d.individual_finance_sent_at&&!d.individual_finance_approved_at);});
}

export function unpaidPayrollRows(rows,isEligible=()=>true){
 const seen=new Set();return rows.filter(row=>{const d=row?.data||{};if(!row?.id||seen.has(row.id)||d.excluded||d._deleted||d._archived||d.paid_at||row.status==='paid'||row.payroll_return_hold||row.payroll_employee_eligible===false||!(Number(d.net)>0)||!isEligible(row))return false;seen.add(row.id);return true;});
}

// Reporting only: current financial approval, never an execution or payment action.
export function financeApprovedUnpaidRows(rows,batchFor){
 return unpaidPayrollRows(rows).filter(row=>{
  const data=row.data,batch=batchFor(row),bd=batch?.data||{};
  if(!batch||batch.status==='paid'||bd.paid_at||bd._deleted||bd._archived)return false;
  const currentRevision=(approval,revision)=>approval!=null&&revision!=null&&String(approval).trim()!==''&&String(revision).trim()!==''&&Number.isSafeInteger(Number(revision))&&Number(approval)===Number(revision);
  const individual=Boolean(data.individual_finance_approved_at)&&currentRevision(data.individual_finance_approved_revision,row.revision);
  const wholeBatch=batch.status==='finance_approved'&&Boolean(bd.finance_approved_at)&&currentRevision(bd.finance_approved_revision,batch.revision);
  return individual||wholeBatch;
 });
}
