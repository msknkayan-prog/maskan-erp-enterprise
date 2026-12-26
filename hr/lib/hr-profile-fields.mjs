export const hrProfileFields=[['hire_date','تاريخ التعيين'],['leave_balance_mode','طريقة احتساب رصيد الإجازة'],['manual_leave_entitlement','إجمالي الاستحقاق اليدوي (أيام)'],['opening_leave','رصيد الإجازات المرحّل (أيام)'],['opening_leave_confirmed','اعتماد الرصيد المرحّل']];
export const hrProfileKeys=hrProfileFields.map(([key])=>key);
export function validateHrProfilePatch(previous,patch,today){
 if(!hrProfileKeys.some(key=>Object.prototype.hasOwnProperty.call(patch,key)))return;
 const next={...previous,...patch},date=String(next.hire_date||'');
 if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>today))throw Error('تاريخ التعيين غير صالح أو في المستقبل');
 if(date&&next.leave_restart_date&&date>next.leave_restart_date)throw Error('تاريخ التعيين لا يتجاوز تاريخ تسوية الإجازات');
 if(date&&next.contract_expiry_mode==='manual'&&next.contract_expiry&&date>=next.contract_expiry)throw Error('تاريخ التعيين يجب أن يسبق انتهاء العقد');
 const mode=next.leave_balance_mode||'auto';
 if(!['auto','manual'].includes(mode)||next.contract_expiry_mode==='manual'&&mode==='manual')throw Error('طريقة احتساب الإجازة غير صالحة مع انتهاء العقد اليدوي');
 if(next.opening_leave_confirmed&&!['yes','no'].includes(next.opening_leave_confirmed))throw Error('اعتماد الرصيد المرحّل غير صالح');
 for(const key of ['manual_leave_entitlement','opening_leave']){
  const raw=String(next[key]??'').trim();
  if((key==='manual_leave_entitlement'&&mode==='manual'||key==='opening_leave'&&next.opening_leave_confirmed==='yes')&&!raw)throw Error('أدخل عدد أيام الرصيد');
  if(raw!==''&&(!/^\d+(?:\.\d{1,2})?$/.test(raw)||!Number.isFinite(Number(raw))))throw Error('أدخل رصيد إجازات غير سالب بحد أقصى منزلتين عشريتين');
 }
}
