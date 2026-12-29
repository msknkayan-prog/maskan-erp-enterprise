import {leaveCalendarDays,leaveBalanceCharge,leaveNextDate} from './modules.mjs';
import {returnPeriodAttendance,salaryAbsenceDeduction} from './payroll-attendance.mjs';

const active=r=>!r?.data?._deleted&&!r?.data?._archived;
const approved=r=>r.module==='leave'&&active(r)&&['approved','finance','paid'].includes(r.status);
const validDay=v=>typeof v==='string'&&leaveCalendarDays(v,v)===1;
const nextMonth=m=>{const [y,n]=m.split('-').map(Number);return new Date(Date.UTC(y,n,1)).toISOString().slice(0,7);};
const monthRange=(start,back)=>{const months=[];if(!validDay(start)||!validDay(back)||back<start)return months;for(let m=start.slice(0,7);m<=back.slice(0,7)&&months.length<2400;m=nextMonth(m))months.push(m);return months;};

// Build one date-deduplicated account per recorded return. No financial posting is
// created from a missing payslip or an ambiguous historic deduction.
export function buildActualLeaveAccounts(records=[]){
 const groups=new Map(),byLeave=new Map(),byEmployee=new Map();
 for(const r of records){
  if(!active(r)||!['leave','returns','payroll'].includes(r.module)||!r.data?.employee_id)continue;
  const key=r.data.employee_id,g=groups.get(key)||{leaves:[],returns:[],payroll:[]};
  if(approved(r))g.leaves.push(r);
  if(r.module==='returns'&&r.status==='completed')g.returns.push(r);
  if(r.module==='payroll'&&!r.data.excluded)g.payroll.push(r);
  groups.set(key,g);
 }
 for(const [employeeId,g] of groups){
  const periods=g.leaves.map(r=>r.data),paidPeriods=periods.filter(d=>['sick','annual_personal_day','umrah'].includes(d.leave_type));
  const claimed=new Map(),monthly=new Map(),accounts=[];
  const ordered=[...g.leaves].sort((a,b)=>String(a.data.start||'').localeCompare(String(b.data.start||''))||String(a.id).localeCompare(String(b.id)));
  for(const leave of ordered){
   const d=leave.data,linked=g.returns.find(r=>r.company===leave.company&&r.data.leave_id===leave.id);
   const actual=linked?.data.actual_return||d.actual_return||'',expected=leaveNextDate(d.end)||'';
   if(!validDay(actual)||!validDay(expected)||leaveCalendarDays(d.start,actual)===null||leaveCalendarDays(d.start,d.end)===null)continue;
   const total=leaveCalendarDays(d.start,actual)-1,approvedCharged=leaveBalanceCharge(d);
   const account={leave_id:leave.id,start:d.start,end:d.end,actual_return:actual,expected_return:expected,actual_calendar_days:total,approved_days:Math.max(0,Number(d.days)||0),annual_balance_days:approvedCharged,late_days:0,unpaid_within_leave:0,unpaid_days:0,paid_payroll_days:0,open_payroll_days:0,pending_days:0,months:[]};
   for(const month of monthRange(d.start,actual)){
    const dates=new Set(),p=returnPeriodAttendance(d,actual,month,paidPeriods,dates,periods);
    if(!p.valid||!dates.size)continue;
    const used=claimed.get(month)||new Set(),newDates=[...dates].filter(date=>!used.has(date));
    for(const date of newDates)used.add(date);claimed.set(month,used);
    const late=newDates.filter(date=>date>d.end).length,within=newDates.length-late;
    if(!newDates.length)continue;
    const detail={month,late_days:late,unpaid_within_leave:within,days:newDates.length,status:'pending'};
    account.months.push(detail);account.late_days+=late;account.unpaid_within_leave+=within;account.unpaid_days+=newDates.length;
    const bucket=monthly.get(month)||[];bucket.push({account,detail,linked});monthly.set(month,bucket);
   }
   byLeave.set(leave.id,account);accounts.push(account);
  }
  for(const [month,entries] of monthly){
   const total=entries.reduce((n,x)=>n+x.detail.days,0),late=entries.reduce((n,x)=>n+x.detail.late_days,0),within=total-late;
   const rows=g.payroll.filter(r=>r.data.month===month);
   // An open payroll is not paid. Require both date-level attendance evidence and
   // a sufficient actual recorded salary deduction before marking a month settled.
   const proof=rows.filter(r=>{
    const d=r.data,wage=Number(d.salary??(Number(d.basic||0)+Number(d.housing||0)+Number(d.transport||0)));
    if(!(wage>0)||!(Number(d.absence_deduction)>0)||Number(d.absence_deduction)+0.005<salaryAbsenceDeduction(wage,total,month))return false;
    if(Array.isArray(d.return_parts)&&d.return_parts.length){
     return entries.every(({account,detail})=>d.return_parts.some(p=>p.leave_id===account.leave_id&&p.actual_return===account.actual_return&&Number(p.late_days)>=detail.late_days&&Number(p.unpaid_leave_days)>=detail.unpaid_within_leave));
    }
    return entries.length===1&&Boolean(entries[0].linked)&&d.return_record_id===entries[0].linked.id&&Number(d.return_late_days||0)>=late&&Number(d.return_unpaid_leave_days||0)>=within;
   });
   const paid=proof.filter(r=>r.status==='paid'||r.data.paid_at),open=proof.filter(r=>r.status!=='paid'&&!r.data.paid_at);
   const status=paid.length===1&&proof.length===1?'settled':open.length===1&&proof.length===1?'open':rows.length?'review':'pending';
   for(const {account,detail} of entries){detail.status=status;if(status==='settled')account.paid_payroll_days+=detail.days;else if(status==='open')account.open_payroll_days+=detail.days;else account.pending_days+=detail.days;}
  }
  if(accounts.length){
   const summary={count:accounts.length,unpaid_days:0,paid_payroll_days:0,open_payroll_days:0,pending_days:0,accounts};
   for(const a of accounts)for(const key of ['unpaid_days','paid_payroll_days','open_payroll_days','pending_days'])summary[key]+=a[key];
   byEmployee.set(employeeId,summary);
  }
 }
 return {byLeave,byEmployee};
}
