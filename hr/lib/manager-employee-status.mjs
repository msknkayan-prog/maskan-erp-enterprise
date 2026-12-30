import {activeSuspension,suspensionPayrollInfo,resignationPayrollInfo} from './paid-leave.mjs';
import {deferredInactivePatch,deferredEmployeeInactive} from './employee-inactive-cutoff.mjs';
import {isReturnEligibleLeave,employeeOnLeave} from './return-to-work.mjs';

export const manualEmployeeStatuses=['active','inactive','needs_review'];
const validRecord=r=>!r.data?._deleted&&!r.data?._archived;
const currentStatus=e=>String(e?.data?.employment_status||e?.data?.employee_status||'').trim();
export function employeeStatusLockReason(employee,records,today){
 const d=employee?.data||{},id=employee?.id;
 if(!id||d._deleted||d._archived)return 'سجل الموظف غير متاح';
 if(resignationPayrollInfo(employee).date)return 'حالة الموظف محكومة باستقالة معتمدة؛ يلزم إجراء إعادة تعيين مستقل';
 if(['terminated','منتهي الخدمة'].includes(currentStatus(employee))||records.some(r=>r.module==='terminations'&&validRecord(r)&&r.data.employee_id===id&&['approved','completed','paid'].includes(r.status)&&(!r.data.date||r.data.date<=today)))return 'حالة انتهاء الخدمة تُراجع من سجل الإنهاء';
 if(activeSuspension(records,id,today)||records.some(r=>r.module==='work_suspensions'&&r.status==='approved'&&validRecord(r)&&r.data.employee_id===id&&!r.data.start_date)||d.suspension_status_id)return 'حالة الموظف محكومة بقرار إيقاف معتمد؛ استخدم رفع الإيقاف';
 const leaves=records.filter(r=>r.module==='leave'&&r.data?.employee_id===id&&validRecord(r)&&isReturnEligibleLeave(r)&&(!r.data.start||r.data.start<=today)&&!(r.data.return_status==='completed'&&r.data.actual_return&&r.data.actual_return<=today)&&!records.some(x=>x.module==='returns'&&validRecord(x)&&x.data?.leave_id===r.id&&['approved','completed','paid'].includes(x.status)&&x.data?.actual_return&&x.data.actual_return<=today));
 if(leaves.some(r=>!r.data.end||r.data.end>=today)||employeeOnLeave(employee)&&leaves.length)return 'حالة الإجازة محكومة بالطلب المعتمد؛ استخدم سجل المباشرة';
 return '';
}
export function managerEmployeeStatusPatch(employee,next,records,today,actor,now){
 const reason=employeeStatusLockReason(employee,records,today);
 if(reason)throw Error(reason);
 if(!manualEmployeeStatuses.includes(next))throw Error('اختر نشط أو غير نشط أو بحاجة مراجعة. حالة الإجازة تُسجل من طلب الإجازة المعتمد.');
 const from=currentStatus(employee);
 const patch=deferredInactivePatch(employee,next,today);
 return {...patch,manager_employment_status_change:{from,to:next,effective_date:patch.deferred_inactive?.effective_date||today,at:now,by:actor}};
}
// Existing unpaid payroll rows remain visible for review; no amount is calculated or changed by a profile edit.
export function manualEmployeeStatusPayrollReview(employee,records,month){
 const change=employee?.data?.manager_employment_status_change;
 if(deferredEmployeeInactive(employee))return false;
 if(!change||!/^\d{4}-\d{2}$/.test(month)||!/^\d{4}-\d{2}-\d{2}$/.test(String(change.effective_date||'')))return false;
 if(!['inactive','needs_review'].includes(change.to)||change.to!==currentStatus(employee)||month>change.effective_date.slice(0,7))return false;
 return !suspensionPayrollInfo(employee,records,month).affected;
}
