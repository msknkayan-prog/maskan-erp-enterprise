import {isFullyPaidLeave} from './paid-leave.mjs';
// Shared Saudi monthly-payroll absence arithmetic.
// Days of approved paid leave are never converted to unpaid absence.
const dateMs=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))?Date.parse(value+'T00:00:00Z'):NaN;
const DAY=86400000;
export function payrollMonthDays(month){const v=String(month||'');if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(v))return 30;const [y,m]=v.split('-').map(Number);return new Date(Date.UTC(y,m,0)).getUTCDate();}
export const salaryAbsenceDeduction=(salary,days,month)=>{const total=payrollMonthDays(month);return Math.round(Math.max(0,Number(salary||0))*Math.min(total,Math.max(0,Number(days||0)))/total*100)/100;};
export function returnPeriodAttendance(leave,actualReturn,month,paidPeriods=[],absenceDates=null,approvedPeriods=[]){
 const start=dateMs(leave?.start),end=dateMs(leave?.end),back=dateMs(actualReturn),from=dateMs(month+'-01');
 const y=Number(String(month).slice(0,4)),m=Number(String(month).slice(5,7)),monthDays=payrollMonthDays(month);
 if(!Number.isFinite(start)||!Number.isFinite(end)||!Number.isFinite(back)||!Number.isFinite(from)||m<1||m>12||end<start||back<start)return {absence_days:0,payable_days:monthDays,unpaid_leave_days:0,late_days:0,valid:false};
 const until=Date.UTC(y,m,1);
 const overlap=(a,b,protectedPeriods=paidPeriods)=>{
  let count=0;
  for(let t=Math.max(a,from);t<Math.min(b,until);t+=DAY){
   const date=new Date(t).toISOString().slice(0,10);
   if(!protectedPeriods.some(period=>period.start<=date&&date<=period.end)){count++;absenceDates?.add(date);}
  }
  return count;
 };
 const unpaid=isFullyPaidLeave(leave?.leave_type)?0:leave?.leave_type==='unpaid'||leave?.leave_payment==='unpaid'
  ?Math.ceil((end-start)/DAY)+1
  :Math.min(Math.max(0,Number(leave?.unpaid_days||0)),Math.ceil((end-start)/DAY)+1);
 // Mixed annual leave: the explicitly unpaid tail of the approved request is deductible.
 const unpaidStart=end-(unpaid-1)*DAY;
 const unpaidDays=unpaid?overlap(unpaidStart,Math.min(end+DAY,back)):0;
 // Late return outside the approved period is unpaid until the day before actual attendance.
 // A consecutive approved leave is not an overdue return, even when its own days are unpaid.
 const late=overlap(end+DAY,back,[...paidPeriods,...approvedPeriods]);
 const absenceDays=Math.min(monthDays,unpaidDays+late);
 return {absence_days:absenceDays,payable_days:monthDays-absenceDays,unpaid_leave_days:unpaidDays,late_days:late,valid:true};
}
