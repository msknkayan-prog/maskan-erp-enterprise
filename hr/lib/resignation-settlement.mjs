import {annualLeave,leaveEntitlement,leaveBalanceCharge} from './modules.mjs';
import {entitlementRounding,validateEntitlementRounding} from './financial-entitlement-rounding.mjs';
const DAY=86400000;
const validDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const round=v=>Math.round(v*100)/100;
const amount=v=>v!==null&&v!==undefined&&v!==''&&typeof v!=='boolean'&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1e9;
const nextDay=v=>new Date(Date.parse(v)+DAY).toISOString().slice(0,10);
function tenure(hire,end){
 if(!validDay(hire)||!validDay(end)||hire>end)return null;
 const [y,m,d]=hire.split('-').map(Number),stop=Date.parse(nextDay(end));
 const anniversary=n=>Date.UTC(y+n,m-1,Math.min(d,new Date(Date.UTC(y+n,m,0)).getUTCDate()));
 let years=new Date(stop).getUTCFullYear()-y;
 if(anniversary(years)>stop)years--;
 const exact=years+(stop-anniversary(years))/(anniversary(years+1)-anniversary(years));
 return {years,exact,days:(stop-Date.parse(hire))/DAY};
}
function firstYearAccrual(hire,at){
 if(!validDay(hire)||!validDay(at)||at<=hire)return 0;
 const [y,m,d]=hire.split('-').map(Number),ann=Date.UTC(y+1,m-1,Math.min(d,new Date(Date.UTC(y+1,m,0)).getUTCDate()));
 const ms=Date.parse(at);
 return ms<ann?21*(ms-Date.parse(hire))/(ann-Date.parse(hire)):0;
}
// Regular voluntary resignation estimate (Saudi Labour Law arts. 84, 85, 111).
// Exception cases and incomplete employment records require an explicit finance review.
export function resignationSettlementSnapshot(employee,leaves,cutoff){
 if(!validDay(cutoff))throw Error('تاريخ اعتماد الاستقالة غير صالح');
 const d=employee.data||{},flags=[];
 const wage=Number(d.salary??d.total_monthly_salary??(Number(d.basic||0)+Number(d.housing||0)+Number(d.transport||0)));
 const monthly=Number.isFinite(wage)&&wage>0&&wage<=1e7?round(wage):null;
 const service=tenure(d.hire_date,cutoff);
 if(!service)flags.push('تاريخ التعيين أو مدة الخدمة غير مكتملة');
 if(monthly===null)flags.push('الأجر الأخير يحتاج التحقق');
 const full=service&&monthly!==null?round(monthly*(Math.min(service.exact,5)/2+Math.max(0,service.exact-5))):null;
 const factor=service?service.exact<2?0:service.exact<=5?1/3:service.exact<10?2/3:1:null;
 const serviceAmount=full===null||factor===null?null:round(full*factor);
 const asOf=nextDay(cutoff);
 let entitlement=leaveEntitlement(d,asOf);
 const manual=d.contract_expiry_mode!=='manual'&&d.leave_balance_mode==='manual'&&!d.leave_restart_date;
 if(!manual&&entitlement!==null&&validDay(d.hire_date)){
  // Existing roster policy is retained, but a departing employee earns a prorated
  // first-year balance as required at final settlement.
  entitlement=round(entitlement+firstYearAccrual(d.hire_date,asOf)-(d.leave_restart_date?firstYearAccrual(d.hire_date,d.leave_restart_date):0));
 }
 if(entitlement===null||!Number.isFinite(entitlement)||d.leave_restart_date&&d.leave_restart_date>cutoff){entitlement=null;flags.push('رصيد الإجازة يحتاج التحقق');}
 if(manual)flags.push('رصيد الإجازة مسجل يدويًا؛ تحقق من الرصيد الفعلي');
 let used=0;
 for(const row of leaves){
  const l=row.data||{};
  if(row.module!=='leave'||!['approved','paid'].includes(row.status)||l.employee_id!==employee.id||l._deleted||l._archived||l.start&&l.start>cutoff)continue;
  const charged=leaveBalanceCharge(l,d.leave_restart_date||'');
  if(!Number.isFinite(charged)){flags.push('يوجد طلب إجازة يحتاج مراجعة');continue;}
  if(charged>0&&(!validDay(l.start)||!validDay(l.end))){flags.push('يوجد سجل إجازة قديم غير مكتمل');}
  if(charged>0&&validDay(l.start)&&validDay(l.end)&&l.end>cutoff){
   used+=Math.min(charged,Math.max(0,(Date.parse(cutoff)-Date.parse(l.start))/DAY+1));
   flags.push('إجازة معتمدة ممتدة بعد الاستقالة؛ راجع الأيام المستخدمة');
  }else used+=charged;
 }
 used=round(used);
 if(entitlement!==null&&used>entitlement)flags.push('الأيام المستخدمة تتجاوز الرصيد المسجل؛ تحقق من التسوية');
 const leaveDays=entitlement===null?null:round(Math.max(0,entitlement-used));
 const leaveAmount=leaveDays===null||monthly===null?null:round(leaveDays*monthly/30);
 const complete=serviceAmount!==null&&leaveAmount!==null;
 const gross=complete?round(serviceAmount+leaveAmount):null;
 return {calculation_version:1,monthly_salary:monthly,hire_date:validDay(d.hire_date)?d.hire_date:null,last_work_date:cutoff,service_days:service?.days??null,service_years:service?round(service.exact):null,service_full_amount:full,service_fraction:factor,service_amount:serviceAmount,leave_entitlement:entitlement,leave_used:used,leave_days:leaveDays,leave_amount:leaveAmount,amount:gross,deductions:0,wages_amount:0,review_flags:[...new Set(flags)],...(complete?entitlementRounding(gross):{net:null,entitlement_rounding:null})};
}
export function reviewedResignationSettlement(data,review){
 if(!amount(review.monthly_salary)||Number(review.monthly_salary)<=0||Number(review.monthly_salary)>1e7||!amount(review.service_amount)||!amount(review.leave_days)||Number(review.leave_days)>10000)throw Error('أدخل الأجر الأخير ومكافأة نهاية الخدمة وأيام الإجازة بعد التحقق منها');
 const wage=round(Number(review.monthly_salary)),service=round(Number(review.service_amount)),days=round(Number(review.leave_days));
 const reason=String(review.reason||'').trim();
 const changed=data.monthly_salary!==wage||data.service_amount!==service||data.leave_days!==days||(data.review_flags||[]).length>0;
 if(reason.length<3||reason.length>2000)throw Error('وثق نتيجة مراجعة الاستحقاق، وأي تعديل أو استثناء');
 const leave=round(days*wage/30),gross=round(leave+service);
 return {...data,monthly_salary:wage,service_amount:service,leave_days:days,leave_amount:leave,amount:gross,deductions:0,wages_amount:0,...entitlementRounding(gross),review_reason:reason,review_adjusted:changed};
}
export function validResignationSettlement(data){
 return data?.source==='resignation'&&amount(data.monthly_salary)&&Number(data.monthly_salary)>0&&amount(data.service_amount)&&amount(data.leave_days)&&amount(data.leave_amount)&&amount(data.amount)&&data.wages_amount===0&&data.deductions===0&&data.leave_amount===round(data.leave_days*data.monthly_salary/30)&&data.amount===round(data.service_amount+data.leave_amount)&&validateEntitlementRounding(data)&&data.net===entitlementRounding(data.amount).net;
}
// Approved requests are never displayed in the general pending-request list;
// payment actions remain available in their dedicated registers/baskets.
export function pendingInboxOpen(row){
 return Boolean(row&&!row.data?._deleted&&!row.data?._archived&&!(row.module==='settlements'&&row.data?.source==='resignation')&&['draft','returned','project_manager','projects_director','hr','finance','manager_review','projects_review','finance_review'].includes(row.status));
}
