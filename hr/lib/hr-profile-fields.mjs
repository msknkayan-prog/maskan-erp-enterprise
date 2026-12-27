export const hrProfileFields=[['hire_date','تاريخ التعيين'],['contract_start','بداية العقد الحالي'],['contract_expiry_mode','طريقة تحديد انتهاء العقد'],['contract_expiry','انتهاء العقد'],['probation_start','بداية فترة التجربة'],['probation_end','نهاية فترة التجربة'],['sponsorship','حالة الكفالة'],['sponsor_company','الشركة الكفيلة'],['leave_restart_date','تاريخ بداية الاستحقاق بعد التسوية'],['leave_balance_mode','طريقة احتساب رصيد الإجازة'],['manual_leave_entitlement','إجمالي الاستحقاق اليدوي (أيام)'],['opening_leave','رصيد الإجازات المرحّل (أيام)'],['opening_leave_confirmed','اعتماد الرصيد المرحّل']];
export const hrProfileKeys=hrProfileFields.map(([key])=>key);
const exactDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
export function validateHrProfilePatch(previous,patch,today,company=''){
 const touched=keys=>keys.some(key=>Object.prototype.hasOwnProperty.call(patch,key));
 if(!touched(hrProfileKeys))return;
 const next={...previous,...patch},date=String(next.hire_date||''),start=String(next.contract_start||''),expiry=String(next.contract_expiry||''),contractMode=next.contract_expiry_mode||'auto';
 for(const key of ['hire_date','contract_start','contract_expiry','probation_start','probation_end','leave_restart_date']){
  const value=String(patch[key]||'');
  if(touched([key])&&value&&!exactDate(value))throw Error('تاريخ غير صالح: '+key);
 }
 if(touched(['hire_date'])&&date>today)throw Error('تاريخ التعيين غير صالح أو في المستقبل');
 if(touched(['hire_date','leave_restart_date'])&&next.leave_restart_date){
  const restart=String(next.leave_restart_date);
  if(!exactDate(restart)||!exactDate(date)||restart<date||restart>today)throw Error('أدخل تاريخ تسوية صحيحًا بين تاريخ التعيين واليوم');
 }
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

// One ordered, lossless section layout for the standard employee form (GM and authorized HR).
// Keep the employment dates above the long general form so blank dates are easy to find.
export const employeeProfileSections=[
 ['employment','التعيين والعقد وفترة التجربة',['hire_date','contract_start','contract_expiry_mode','contract_expiry','probation_start','probation_end','probation']],
 ['identity','بيانات الموظف والهوية والتواصل',['name','code','document_no','employment_status','job','department','nationality','gender','identity','phone','home_phone','email','sponsorship','sponsor_company','iqama_expiry','health_insurance_expiry']],
 ['leave','رصيد الإجازات والتسوية',['leave_balance_mode','manual_leave_entitlement','opening_leave','opening_leave_confirmed','leave_restart_date','last_leave_request']],
 ['assignment','الشركة والمشروع والمدير',['working_company','project_id','manager','supervisor_account']],
 ['finance','البيانات المالية',['salary','basic','housing','transport','bank_amount','cash_amount','payment_method','bank','iban']],
 ['notes','الملاحظات',['notes']]
];
export function groupedEmployeeEditorFields(fields){
 const available=new Map(fields.map(field=>[field.key,field]));
 const result=[];
 for(const [id,label,keys] of employeeProfileSections){
  const section=keys.map(key=>available.get(key)).filter(Boolean);
  if(!section.length)continue;
  result.push({key:'__section_'+id,type:'employee_section',label,sectionId:id},...section);
  for(const key of keys)available.delete(key);
 }
 if(available.size)result.push({key:'__section_other',type:'employee_section',label:'بيانات أخرى',sectionId:'other'},...available.values());
 return result;
}
export function employeeHireDateReviewFlags(previous,date){
 const flags=Array.isArray(previous)?previous.filter(flag=>!['تاريخ التعيين غير متوفر','تاريخ التعيين يحتاج استكمال'].includes(flag)):[];
 return date?flags:[...flags,'تاريخ التعيين يحتاج استكمال'];
}

// Explicit employee-register-only read grant, independent of general payroll permission.
export const hrEmployeeFinancePermission='hr_employee_finance:view';
export function hrEmployeeFinanceViewGranted(user){
 if(user?.role!=='hr'||user.is_active===false)return false;
 try {
  const p=typeof user.permissions==='string'?JSON.parse(user.permissions||'{}'):user.permissions||{};
  return p['hr_employee_profile_all:edit']===true&&p[hrEmployeeFinancePermission]===true&&p['employees:view']!==false;
 } catch{return false;}
}
export const hrEmployeeFinanceFields=[
 ['salary','الأجر الشهري الإجمالي'],['basic','الراتب الأساسي'],['housing','بدل السكن'],['transport','بدل النقل'],
 ['bank_amount','مبلغ التحويل البنكي الشهري'],['cash_amount','المبلغ النقدي الشهري'],['payment_method','طريقة الصرف'],
 ['bank','اسم البنك'],['iban','الآيبان (آخر 4 أرقام فقط)']
].map(([key,label])=>({key,label,type:'employee_finance_readonly'}));
// Called only for employee rows that passed the register's company/project visibility filter.
export function hrEmployeeFinanceProjection(user,row){
 if(!hrEmployeeFinanceViewGranted(user)||row?.module!=='employees'||row.data?._deleted||row.data?._archived)return null;
 const d=row.data||{},summary={};
 for(const key of ['salary','basic','housing','transport','bank_amount','cash_amount']){
  const value=d[key];
  if(value!==null&&value!==undefined&&String(value).trim()!==''&&Number.isFinite(Number(value)))summary[key]=Number(value);
 }
 if(!Object.hasOwn(summary,'cash_amount')&&Object.hasOwn(summary,'salary')&&Object.hasOwn(summary,'bank_amount')&&summary.salary>=summary.bank_amount)summary.cash_amount=(Math.round(summary.salary*100)-Math.round(summary.bank_amount*100))/100;
 if(['bank','cash','mixed'].includes(d.payment_method))summary.payment_method=d.payment_method;
 if(typeof d.bank==='string'&&d.bank.trim())summary.bank=d.bank.trim().slice(0,300);
 if(typeof d.iban==='string'&&d.iban.trim()){
  const clean=d.iban.replace(/\s/g,'');const digits=clean.match(/\d{4}$/);
  if(digits&&clean.length>=8)summary.iban='•••• '+digits[0];
 }
 return summary;
}
export function hrEmployeeFinanceDisplay(summary,key){
 const value=summary?.[key];
 if(value===null||value===undefined||value==='')return 'غير مسجل';
 if(key==='payment_method')return ({bank:'تحويل بنكي',cash:'كاش',mixed:'كاش وتحويل بنكي'})[value]||'غير مسجل';
 return typeof value==='number'?value.toLocaleString('ar-SA',{minimumFractionDigits:2,maximumFractionDigits:2})+' ر.س':String(value);
}
