// A month-only link contains no employee identifiers or amounts. Access is enforced by the portal.
export const validPayrollNoticeMonth=value=>typeof value==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(value);
export const validPayrollNoticeBatch=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(value);
export const financeNoticePath=(batch,month)=>validPayrollNoticeBatch(batch)?'/?payroll_batch='+encodeURIComponent(batch):validPayrollNoticeMonth(month)?'/?payroll_month='+encodeURIComponent(month):'/';
export const financeNoticeUrl=month=>validPayrollNoticeMonth(month)?'https://maskan-hr-cloud.vercel.app/?payroll_month='+month:'';
export const appendFinanceNoticeLink=(summary,month)=>summary&&financeNoticeUrl(month)?summary+'\n\nعرض مسير الرواتب (يتطلب تسجيل الدخول):\n'+financeNoticeUrl(month):summary;
