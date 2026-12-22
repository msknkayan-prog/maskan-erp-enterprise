import {isAuthorizedProjectManagerAccount,magdiProjectManagerName} from './project-manager-roster.mjs';
import {payrollMonthDays} from './payroll-attendance.mjs';

const fields=[
 ['overtime_hours','monthly_overtime:edit',300],
 ['absence_days','monthly_absence:edit',31],
 ['bonus','monthly_bonus:edit',1000000],
 ['extra_allowance','monthly_allowance:edit',1000000],
 ['deductions','monthly_deductions:edit',1000000],
 ['unscheduled_advance_deduction','monthly_deductions:edit',1000000]
];
const grants=member=>{
 try{const p=typeof member?.permissions==='string'?JSON.parse(member.permissions||'{}'):member?.permissions||{};return p&&typeof p==='object'&&!Array.isArray(p)?p:{};}catch{return {};}
};
// Monthly grants permit only the selected inputs for an assigned employee.
// Sending, cost allocation, basic wages and payment approval remain independent.
export function managerPayrollMonthlyViewAccess(member,permission){
 if(!String(member?.email||'').trim()||!isAuthorizedProjectManagerAccount(member,magdiProjectManagerName))return false;
 const p=grants(member),assignedSalary=member.role==='hr'&&p.assigned_payroll_only===true;
 return Boolean((permission(member,'salary_data','view')||assignedSalary)&&permission(member,'payroll','view')&&permission(member,'payroll_batches','view'));
}
export function managerPayrollMonthlyEditKeys(member,permission){
 if(!managerPayrollMonthlyViewAccess(member,permission))return [];
 const p=grants(member);
 return fields.filter(([,grant])=>p[grant]===true).map(([key])=>key);
}
export function managerPayrollMonthlyInputPatch(member,permission,input,month){
 const allowed=managerPayrollMonthlyEditKeys(member,permission);
 if(!allowed.length||!input||typeof input!=='object'||Array.isArray(input)||!Object.keys(input).length||Object.keys(input).some(key=>!allowed.includes(key)))throw Error('المدخلات الشهرية تتجاوز الحقول المسموح بها');
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month||'')))throw Error('شهر غير صالح');
 const patch={};
 for(const key of Object.keys(input)){
  const value=input[key],number=Number(value),max=key==='absence_days'?payrollMonthDays(month):fields.find(field=>field[0]===key)[2];
  if(!['number','string'].includes(typeof value)||typeof value==='string'&&!value.trim()||!Number.isFinite(number)||number<0||number>max)throw Error('قيمة غير صالحة للمدخلات الشهرية');
  patch[key]=Math.round(number*100)/100;
 }
 return patch;
}

// Monthly input edits invalidate the previous review, not necessarily the salary.
// A system-generated marker may be cleared only by the existing full payroll
// validation. Never relabel an unexplained or genuine financial exception.
export const managerMonthlyReviewNotice='تحديث المدخلات الشهرية للموظف';
export function managerMonthlyReviewReason(previous){
 const reason=String(previous?.review_reason||'').trim();
 if(previous?.needs_review===true&&!reason)return '';
 return [...new Set([...reason.split('؛').map(value=>value.trim()).filter(Boolean),managerMonthlyReviewNotice])].join('؛ ');
}
