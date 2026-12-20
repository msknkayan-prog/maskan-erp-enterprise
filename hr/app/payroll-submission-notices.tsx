// @ts-nocheck
'use client';
import {groupPayrollSubmissionNotices} from '../lib/payroll-submission-notices.mjs';
export function PayrollSubmissionNotices({notices=[],month,monitorAll,onOpen}){
 const groups=groupPayrollSubmissionNotices(notices);
 return <section className="panel payroll-submission-notices" dir="rtl" aria-label="رواتب لم ترسل إلى إدارة المشاريع">
  <div className="payroll-notice-header"><div><h3>رواتب لم تُرسل إلى إدارة المشاريع</h3><small>مسير شهر {month} · {monitorAll?'حسب المدير المباشر':'الموظفون المخصصون لك'}</small></div><strong className="payroll-notice-count" aria-live="polite">{notices.length} موظف</strong></div>
  {!notices.length?<p className="payroll-notice-empty">لا توجد رواتب بانتظار الإرسال من مدراء المشاريع.</p>:<>
   <p className="payroll-notice-description">{monitorAll?'تابع الموظفين الذين لم يرسل مدراؤهم مسيراتهم الشهرية.':'راجع رواتب الموظفين التالية وأرسلها لإدارة المشاريع.'} يختفي الإشعار تلقائيًا بعد الإرسال أو الاعتماد.</p>
   {groups.map(group=><details className="payroll-notice-group" key={group.managerEmail} open={!monitorAll||groups.length===1?true:undefined}><summary><strong>{group.managerName}</strong><span>{group.items.length} موظف</span></summary><div className="table-wrap payroll-notice-table"><table><thead><tr><th>الموظف / الرقم الوظيفي</th><th>شركة العمل</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{group.items.map(item=><tr key={item.id}><td><strong>{item.employeeName}</strong><small>{item.employeeNumber||'—'}</small></td><td>{item.company}</td><td>{item.status}</td><td><button type="button" onClick={()=>onOpen(item)}>فتح المسير</button></td></tr>)}</tbody></table></div></details>)}
  </>}
 </section>;
}
