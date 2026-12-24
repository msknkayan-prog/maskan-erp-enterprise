import {approvedPaidLeaves,resignationPayrollInfo} from './paid-leave.mjs';
import {returnPeriodAttendance,salaryAbsenceDeduction,payrollMonthDays} from './payroll-attendance.mjs';
const activeLeaveStatus=status=>['approved','paid','finance'].includes(status);
// Suspension intervals are [start, actual return); open decisions project through the payroll month end.
// Historical decisions with no explicit wage treatment must be reviewed, never silently deducted.
const dateMs=value=>{const v=String(value||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return NaN;const t=Date.parse(v+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v?t:NaN;};
const DAY=86400000;
export function suspensionAttendance(records,employeeId,month){
 const from=dateMs(month+'-01'),until=Number.isFinite(from)?Date.UTC(new Date(from).getUTCFullYear(),new Date(from).getUTCMonth()+1,1):NaN;
 const dates=new Set(),unpaid=new Set(),pending=new Set(),parts=[];
 if(!Number.isFinite(from))return {days:0,unpaid_days:0,pending_days:0,parts,unpaid_dates:[]};
 for(const row of records){
  const d=row.data||{};
  if(row.module!=='work_suspensions'||!['approved','completed'].includes(row.status)||d.employee_id!==employeeId||d._deleted||d._archived)continue;
  const start=dateMs(d.start_date);
  if(!Number.isFinite(start))continue;
  // A work-day cutoff includes the last day worked. Legacy paid and unpaid decisions
  // retain their original meaning. No deduction can be inferred from an invalid cutoff.
  const cutoff=d.salary_treatment==='through_last_work_day',last=dateMs(d.last_work_day);
  const validCutoff=cutoff&&Number.isFinite(last)&&last<start;
  const effectiveStart=validCutoff?last+DAY:start;
  const resume=row.status==='completed'?dateMs(d.resume_date||String(d.resumed_at||'').slice(0,10)):until;
  if(!Number.isFinite(resume)||(row.status==='completed'&&resume<start))continue;
  const lo=Math.max(effectiveStart,from),hi=Math.min(resume,until);
  if(hi<=lo)continue;
  const mode=validCutoff||['paid','unpaid'].includes(d.salary_treatment)?d.salary_treatment:'pending';
  for(let t=lo;t<hi;t+=DAY){const key=new Date(t).toISOString().slice(0,10);dates.add(key);if(mode==='unpaid'||validCutoff)unpaid.add(key);if(mode==='pending')pending.add(key);}
  parts.push({suspension_id:row.id,start_date:d.start_date,...(validCutoff?{last_work_day:d.last_work_day}:{}),resume_date:row.status==='completed'?(d.resume_date||String(d.resumed_at||'').slice(0,10)):null,from:new Date(lo).toISOString().slice(0,10),through:new Date(hi-DAY).toISOString().slice(0,10),days:(hi-lo)/DAY,salary_treatment:mode});
 }
 parts.sort((a,b)=>a.from.localeCompare(b.from)||String(a.suspension_id).localeCompare(String(b.suspension_id)));
 const count=set=>Math.min(payrollMonthDays(month),set.size);
 return {days:count(dates),unpaid_days:count(unpaid),pending_days:count(pending),parts,unpaid_dates:[...unpaid].sort()};
}

export function payrollAttendanceFromRecords(records,employeeId,month){
 const leaves=records.filter(r=>r.module==='leave'&&r.data?.employee_id===employeeId&&!r.data?._deleted&&activeLeaveStatus(r.status));
 const returns=records.filter(r=>r.module==='returns'&&!r.data?._deleted&&r.data?.employee_id===employeeId);
 const paidPeriods=approvedPaidLeaves(leaves,month).map(r=>r.data);
 const approvedPeriods=leaves.filter(r=>!r.data._archived).map(r=>r.data);
 const parts=[],leaveAbsenceDates=new Set();
 for(const leave of leaves){
  const linked=returns.find(r=>r.data?.leave_id===leave.id);
  const actual=linked?.data?.actual_return||leave.data?.actual_return;
  // Only a recorded actual return can establish the number of unpaid/late days.
  if(!actual)continue;
  const attendance=returnPeriodAttendance(leave.data,actual,month,paidPeriods,leaveAbsenceDates,approvedPeriods);
  if(attendance.valid&&(attendance.absence_days||attendance.unpaid_leave_days||attendance.late_days)){
   parts.push({leave_id:leave.id,actual_return:actual,...attendance});
  }
 }
 const suspension=suspensionAttendance(records,employeeId,month);
 const paidDate=date=>paidPeriods.some(period=>period.start<=date&&date<=period.end);
 const unpaidSuspensionDates=suspension.unpaid_dates.filter(date=>!paidDate(date));
 // After the final approval day there is no further salary accrual. Union dates
 // with leave/suspension absences so an overlapping period is never charged twice.
 const employee=records.find(r=>r.module==='employees'&&r.id===employeeId);
 const resignation=resignationPayrollInfo(employee,month),resignationDates=[];
 if(resignation.due){const last=dateMs(resignation.date),end=Date.UTC(new Date(last).getUTCFullYear(),new Date(last).getUTCMonth()+1,1);
  for(let t=last+DAY;t<end;t+=DAY)resignationDates.push(new Date(t).toISOString().slice(0,10));
 }
 const combined=new Set([...leaveAbsenceDates,...unpaidSuspensionDates,...resignationDates]);
 const additional=unpaidSuspensionDates.filter(date=>!leaveAbsenceDates.has(date)).length;
 const monthDays=payrollMonthDays(month);
 const absenceDays=Math.min(monthDays,combined.size);
 return {absence_days:absenceDays,absence_deduction:0,payable_days:monthDays-absenceDays,return_parts:parts,suspension_days:suspension.days,suspension_unpaid_days:Math.min(absenceDays,additional),suspension_pending_days:suspension.pending_days,suspension_parts:suspension.parts,
  ...(resignation.due?{resignation_id:resignation.id,resignation_last_day:resignation.date,resignation_days:resignationDates.length}:{}),
  return_to_work_at:parts.length?parts.map(p=>p.actual_return).sort().at(-1):null};
}
export function payrollAttendanceForSalary(records,employeeId,month,salary){
 const x=payrollAttendanceFromRecords(records,employeeId,month);
 return {...x,absence_deduction:salaryAbsenceDeduction(salary,x.absence_days,month)};
}

// A correction recorded on a suspension can explain the exact days already deducted
// on a signed handoff. Keep the sent row immutable and check its reconstructed
// attendance against the current records at every approval and payment boundary.
export function sentSuspensionView(row,records){
 const d=row.data;
 if(!d?.individual_finance_sent_at||!d.split_confirmed||d.excluded||d._deleted||d._archived||d.paid_at||
    d.individual_finance_revision!==row.revision||!Number.isInteger(row.revision)||
    d.suspension_parts?.length!==1||d.return_absence_days!==0||d.suspension_unpaid_days!==0||
    d.suspension_pending_days!==0||d.return_parts?.length||d.return_to_work_at)return row;
 const part=d.suspension_parts[0],days=d.absence_days;
 if(part?.salary_treatment!=='paid'||!Number.isInteger(days)||days<=0||days!==part.days||
    d.suspension_days!==days||part.resume_date!==null||part.from!==part.start_date||
    d.return_payable_days!==payrollMonthDays(d.month)-days||
    salaryAbsenceDeduction(d.salary,days,d.month)!==d.absence_deduction)return row;
 const decision=records.find(s=>s.module==='work_suspensions'&&s.id===part.suspension_id&&
   s.data?.employee_id===d.employee_id&&!s.data._deleted&&!s.data._archived);
 const ref=decision?.data?.reclassified_absence;
 if(!ref||!row.id||ref.payroll_id!==row.id||ref.revision!==row.revision||ref.month!==d.month||
    ref.days!==days||dateMs(ref.last_work_day)+DAY!==dateMs(part.from)||
    dateMs(part.through)-dateMs(part.from)!==(days-1)*DAY)return row;
 const reclassified={...part,salary_treatment:'through_last_work_day',last_work_day:ref.last_work_day};
 return {...row,data:{...d,suspension_parts:[reclassified],suspension_unpaid_days:days,return_absence_days:days}};
}
