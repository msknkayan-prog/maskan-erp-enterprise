import {leaveCalendarDays,leaveChargedDays,fixedLeaveDays} from './modules.mjs';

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
