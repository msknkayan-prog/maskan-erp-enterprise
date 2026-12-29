import {leaveCalendarDays,leaveChargedDays,fixedLeaveDays,leaveNextDate} from './modules.mjs';

// Derive the displayed duration directly from the same date and holiday rules used by normalization.
export function leaveDurationBreakdown(data={}, {legacyPaid=false}={}){
 const {start,end}=data, type=data.leave_type||'annual';
 const calendar=leaveCalendarDays(start,end);
 const invalid=(reason)=>({calendar,total:null,paid:null,unpaid:null,annualCharged:null,excluded:null,reason});
 if(calendar===null)return invalid('حدد تاريخ البداية والنهاية بشكل صحيح.');
 let total;
 try{total=leaveChargedDays(start,end,data.holiday_dates||'',data.holiday_policy||'include');}
 catch{return invalid('راجع تواريخ العطلات المحددة داخل الإجازة.');}
 const fixed=fixedLeaveDays(type);
 if(total<1||fixed!==null&&(total!==fixed||calendar!==fixed))return invalid('راجع التواريخ والمدة المقررة لنوع الإجازة.');
 const result={calendar,total,excluded:calendar-total,paid:null,unpaid:null,annualCharged:null,reason:''};
 const payment=type==='unpaid'?'unpaid':type!=='annual'?'paid':data.leave_payment||(legacyPaid?'paid':'');
 let unpaid=0;
 if(payment==='unpaid')unpaid=total;
 else if(payment==='mixed'&&type==='annual'){
  unpaid=Number(data.unpaid_days);
  if(!Number.isInteger(unpaid)||unpaid<1||unpaid>=total)return {...result,reason:'حدد عدد الأيام غير المدفوعة ضمن مدة الإجازة.'};
 }else if(payment!=='paid')return {...result,reason:'اختر تصنيف الإجازة لاحتساب الأيام المدفوعة وغير المدفوعة.'};
 return {...result,paid:total-unpaid,unpaid,annualCharged:type==='annual'?total-unpaid:0};
}

// Recalculate form values on reopening a record, without mutating the saved record.
export function leaveDraftDurationFields(data={},options={}){
 const b=leaveDurationBreakdown(data,options);
 if(b.total===null)return {days:''};
 return {days:String(b.total),...(b.paid===null?{}:{paid_days:b.annualCharged,unpaid_days:String(b.unpaid)})};
}

// The scheduled return is the day after leave ends. Only the actual return of this
// leave establishes a delay; last_return (a previous leave) is never used.
export function leaveReturnDelay(data={},actualReturn='',approvedPeriods=[]){
 const expected=leaveNextDate(data.end)||'';
 const actual=String(actualReturn||'');
 if(!expected||leaveCalendarDays(data.start,data.end)===null||!actual||leaveCalendarDays(data.start,actual)===null)
  return {expected,actual:actual||'',delayDays:null,unpaidLateDays:null,coveredDays:null};
 const raw=actual>expected?leaveCalendarDays(expected,actual)-1:0;
 // Protect other approved leave periods from double-counting in the payroll.
 const from=Date.parse(expected+'T00:00:00Z'),until=Date.parse(actual+'T00:00:00Z'),DAY=86400000;
 const ranges=approvedPeriods.filter(p=>leaveCalendarDays(p.start,p.end)!==null)
  .map(p=>[Math.max(from,Date.parse(p.start+'T00:00:00Z')),Math.min(until,Date.parse(p.end+'T00:00:00Z')+DAY)])
  .filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);
 let covered=0,cursor=from;
 for(const [a,b] of ranges){if(b>cursor){covered+=Math.max(0,b-Math.max(a,cursor))/DAY;cursor=b}}
 return {expected,actual,delayDays:raw,unpaidLateDays:Math.max(0,raw-covered),coveredDays:covered};
}
export function linkedLeaveReturn(leave,records=[]){
 const d=leave?.data||{};
 const record=leave?.id&&records.find(r=>r.module==='returns'&&r.company===leave.company&&r.status==='completed'&&!r.data?._deleted&&!r.data?._archived&&r.data?.employee_id===d.employee_id&&(r.data?.leave_id===leave.id||r.id===d.return_record_id));
 return {record:record||null,actual:record?.data?.actual_return||d.actual_return||''};
}
