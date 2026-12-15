import {approvedPaidLeaves} from './paid-leave.mjs';
import {returnPeriodAttendance,salaryAbsenceDeduction} from './payroll-attendance.mjs';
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
  const resume=row.status==='completed'?dateMs(d.resume_date||String(d.resumed_at||'').slice(0,10)):until;
  if(!Number.isFinite(resume)||resume<start)continue;
  const lo=Math.max(start,from),hi=Math.min(resume,until);
  if(hi<=lo)continue;
  const mode=['paid','unpaid'].includes(d.salary_treatment)?d.salary_treatment:'pending';
  for(let t=lo;t<hi;t+=DAY){const key=new Date(t).toISOString().slice(0,10);dates.add(key);if(mode==='unpaid')unpaid.add(key);if(mode==='pending')pending.add(key);}
  parts.push({suspension_id:row.id,start_date:d.start_date,resume_date:row.status==='completed'?(d.resume_date||String(d.resumed_at||'').slice(0,10)):null,from:new Date(lo).toISOString().slice(0,10),through:new Date(hi-DAY).toISOString().slice(0,10),days:(hi-lo)/DAY,salary_treatment:mode});
 }
 parts.sort((a,b)=>a.from.localeCompare(b.from)||String(a.suspension_id).localeCompare(String(b.suspension_id)));
 const count=set=>set.size===(until-from)/DAY?30:Math.min(30,set.size);
 return {days:count(dates),unpaid_days:count(unpaid),pending_days:count(pending),parts,unpaid_dates:[...unpaid].sort()};
}

export function payrollAttendanceFromRecords(records,employeeId,month){
 const leaves=records.filter(r=>r.module==='leave'&&r.data?.employee_id===employeeId&&!r.data?._deleted&&activeLeaveStatus(r.status));
 const returns=records.filter(r=>r.module==='returns'&&!r.data?._deleted&&r.data?.employee_id===employeeId);
 const paidPeriods=approvedPaidLeaves(leaves,month).map(r=>r.data);
 const parts=[],leaveAbsenceDates=new Set();
 for(const leave of leaves){
  const linked=returns.find(r=>r.data?.leave_id===leave.id);
  const actual=linked?.data?.actual_return||leave.data?.actual_return;
  // Only a recorded actual return can establish the number of unpaid/late days.
  if(!actual)continue;
  const attendance=returnPeriodAttendance(leave.data,actual,month,paidPeriods,leaveAbsenceDates);
  if(attendance.valid&&(attendance.absence_days||attendance.unpaid_leave_days||attendance.late_days)){
   parts.push({leave_id:leave.id,actual_return:actual,...attendance});
  }
 }
 const suspension=suspensionAttendance(records,employeeId,month);
 const paidDate=date=>paidPeriods.some(period=>period.start<=date&&date<=period.end);
 const unpaidSuspensionDates=suspension.unpaid_dates.filter(date=>!paidDate(date));
 const combined=new Set([...leaveAbsenceDates,...unpaidSuspensionDates]);
 const additional=unpaidSuspensionDates.filter(date=>!leaveAbsenceDates.has(date)).length;
 const absenceDays=suspension.parts.length?Math.min(30,Math.max(combined.size,suspension.unpaid_days===30&&unpaidSuspensionDates.length===suspension.unpaid_dates.length?30:0)):Math.min(30,parts.reduce((sum,p)=>sum+p.absence_days,0));
 return {absence_days:absenceDays,absence_deduction:0,payable_days:30-absenceDays,return_parts:parts,suspension_days:suspension.days,suspension_unpaid_days:Math.min(absenceDays,additional===suspension.unpaid_dates.length&&suspension.unpaid_days===30?30:additional),suspension_pending_days:suspension.pending_days,suspension_parts:suspension.parts,
  return_to_work_at:parts.length?parts.map(p=>p.actual_return).sort().at(-1):null};
}
export function payrollAttendanceForSalary(records,employeeId,month,salary){
 const x=payrollAttendanceFromRecords(records,employeeId,month);
 return {...x,absence_deduction:salaryAbsenceDeduction(salary,x.absence_days)};
}
