export const hrProfileFields=[['hire_date','تاريخ التعيين'],['contract_start','بداية العقد الحالي'],['contract_expiry_mode','طريقة تحديد انتهاء العقد'],['contract_expiry','انتهاء العقد'],['probation_start','بداية فترة التجربة'],['probation_end','نهاية فترة التجربة'],['sponsorship','حالة الكفالة'],['sponsor_company','الشركة الكفيلة'],['leave_balance_mode','طريقة احتساب رصيد الإجازة'],['manual_leave_entitlement','إجمالي الاستحقاق اليدوي (أيام)'],['opening_leave','رصيد الإجازات المرحّل (أيام)'],['opening_leave_confirmed','اعتماد الرصيد المرحّل']];
export const hrProfileKeys=hrProfileFields.map(([key])=>key);
const exactDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
export function validateHrProfilePatch(previous,patch,today,company=''){
 const touched=keys=>keys.some(key=>Object.prototype.hasOwnProperty.call(patch,key));
 if(!touched(hrProfileKeys))return;
 const next={...previous,...patch},date=String(next.hire_date||''),start=String(next.contract_start||''),expiry=String(next.contract_expiry||''),contractMode=next.contract_expiry_mode||'auto';
 for(const key of ['hire_date','contract_start','contract_expiry','probation_start','probation_end']){
  const value=String(patch[key]||'');
  if(touched([key])&&value&&!exactDate(value))throw Error('تاريخ غير صالح: '+key);
 }
 if(touched(['hire_date'])&&date>today)throw Error('تاريخ التعيين غير صالح أو في المستقبل');
 if(touched(['hire_date'])&&date&&next.leave_restart_date&&date>next.leave_restart_date)throw Error('تاريخ التعيين لا يتجاوز تاريخ تسوية الإجازات');
 if(touched(['hire_date','contract_start','contract_expiry','contract_expiry_mode','leave_balance_mode'])){
  if(!['auto','manual'].includes(contractMode))throw Error('طريقة تحديد انتهاء العقد غير صالحة');
  if(contractMode==='manual'&&(!exactDate(expiry)||(date&&expiry<=date)||(start&&expiry<=start)))throw Error('حدد انتهاء عقد صحيحًا بعد تاريخ التعيين وبداية العقد');
  if(contractMode==='manual'&&(next.leave_balance_mode||'auto')==='manual')throw Error('طريقة احتساب الإجازة غير صالحة مع انتهاء العقد اليدوي');
 }
 if(touched(['probation_start','probation_end'])){
  const a=String(next.probation_start||''),b=String(next.probation_end||'');
  if(a&&b&&(!exactDate(a)||!exactDate(b)||b<a))throw Error('راجع تاريخ بداية ونهاية فترة التجربة');
  if(a&&b)patch.probation=String(Math.round((Date.parse(b)-Date.parse(a))/86400000)+1)+' يومًا';
  else if(!a&&!b)patch.probation='';
 }
 if(touched(['sponsorship','sponsor_company'])){
  const status=String(next.sponsorship||'unknown'),sponsor=String(next.sponsor_company||'').trim();
  if(!['yes','no','unknown'].includes(status)||sponsor.length>300)throw Error('حالة الكفالة أو اسم الشركة الكفيلة غير صالح');
  patch.sponsorship=status;
  patch.sponsor_company=status==='yes'?company:status==='unknown'||sponsor===company?'':sponsor;
 }
 if(!touched(['hire_date','contract_expiry_mode','leave_balance_mode','manual_leave_entitlement','opening_leave','opening_leave_confirmed']))return;
 const mode=next.leave_balance_mode||'auto';
 if(!['auto','manual'].includes(mode)||contractMode==='manual'&&mode==='manual')throw Error('طريقة احتساب الإجازة غير صالحة مع انتهاء العقد اليدوي');
 if(next.opening_leave_confirmed&&!['yes','no'].includes(next.opening_leave_confirmed))throw Error('اعتماد الرصيد المرحّل غير صالح');
 for(const key of ['manual_leave_entitlement','opening_leave']){
  const raw=String(next[key]??'').trim();
  if((key==='manual_leave_entitlement'&&mode==='manual'||key==='opening_leave'&&next.opening_leave_confirmed==='yes')&&!raw)throw Error('أدخل عدد أيام الرصيد');
  if(raw!==''&&(!/^\d+(?:\.\d{1,2})?$/.test(raw)||!Number.isFinite(Number(raw))))throw Error('أدخل رصيد إجازات غير سالب بحد أقصى منزلتين عشريتين');
 }
}
