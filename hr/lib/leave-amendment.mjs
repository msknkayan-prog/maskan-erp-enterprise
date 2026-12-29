import {leaveBalanceCharge,leaveEndDate,leaveChargedDays,fixedLeaveDays} from './modules.mjs';

// Date and day inputs are two views of the same inclusive leave interval.
export function leaveAmendmentEndDate(start,days,holidayDates='',policy='include',type='annual'){
 const n=Number(days),fixed=fixedLeaveDays(type);
 if(!Number.isInteger(n)||n<1||n>3660||fixed!==null&&fixed!==n)return '';
 let end=leaveEndDate(start,n);
 if(!end)return '';
 const holidays=[...new Set(String(holidayDates||'').split(',').map(d=>d.trim()).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d&&d>=start))].sort();
 if(holidays.length>60)return '';
 if(policy==='exclude'&&fixed===null){
  for(let i=0;i<=holidays.length;i++){
   const count=holidays.filter(d=>d<=end).length;
   const next=leaveEndDate(start,n+count);
   if(next===end)break;
   end=next;
  }
 }
 const inRange=holidays.filter(d=>d<=end).join(',');
 return leaveChargedDays(start,end,inRange,policy)===n?end:'';
}
export function leaveAmendmentBalance({entitlement,usedOther,previous,next,restart='',approved=false}){
 const oldCharge=approved&&previous?leaveBalanceCharge(previous,restart):0;
 const newCharge=leaveBalanceCharge(next||{},restart);
 const finite=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
 const round=v=>Math.round(v*100)/100;
 const before=finite(entitlement)&&finite(usedOther)?round(Number(entitlement)-Number(usedOther)):null;
 const after=before===null?null:round(before-newCharge);
 const whole=before===null?null:Math.max(0,Math.floor(before+1e-8));
 const contained=Boolean(previous?.start&&previous?.end&&next?.start&&next?.end&&next.start>=previous.start&&next.end<=previous.end);
 // A correction may preserve or reduce an existing approval without authorizing additional paid days.
 const historicalCorrection=Boolean(approved&&contained&&newCharge<=oldCharge);
 return {oldCharge,newCharge,before,after,whole,historicalCorrection,allowed:historicalCorrection||whole!==null&&newCharge<=whole,shortfall:before===null?null:Math.max(0,round(newCharge-before))};
}
