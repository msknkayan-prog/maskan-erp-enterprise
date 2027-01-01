import {isEditableLeaveDues} from './leave-dues-payment.mjs';
import {entitlementRounding} from './financial-entitlement-rounding.mjs';
const amount=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
// A review is a local preview, not a mutation of a request, the employee or the payroll.
export function leaveRequestSalaryReview({leave,employee,due,canEdit=false}={}){
 const d=due?.data||{},l=leave?.data||{},eligibility=leave?.leave_dues_eligibility;
 if(d.source==='balance_settlement')return {basis:null,source:'تسوية تذكرة',editable:false};
 if(d.annual_claim_no)return {basis:amount(d.salary_basis),source:'حسب رواتب الأشهر',editable:false};
 const locked=Boolean(due&&(!isEditableLeaveDues(due)||d._deleted||d._archived||d.paid_at||d.payment_reference||d.payment_receipt||d.dues_approval?.finance_notified_at));
 if(locked)return {basis:amount(d.salary_basis),source:'راتب البيان المحفوظ',editable:false};
 const candidates=[[d.salary_basis,'راتب البيان المحفوظ'],[l.leave_salary_basis,'راتب الإجازة المعتمد'],[l.employee_snapshot?.salary,'راتب الطلب المرجعي'],[employee?.data?.salary,'الراتب الحالي المرجعي']];
 const picked=candidates.find(([v])=>amount(v)!==null);
 const days=amount(eligibility?.payable_wage_days??eligibility?.paid);
 const eligible=Boolean(leave?.module==='leave'&&leave.status==='approved'&&!l._deleted&&!l._archived&&eligibility&&eligibility.paid!=null&&!eligibility.payroll_review_required&&days>0);
 const editable=Boolean(canEdit&&eligible);
 return {basis:picked?amount(picked[0]):null,source:picked?picked[1]:'لم يحدد الراتب',editable,days,travel:amount(d.travel_amount)??0,other:amount(d.other_amount)??0,deductions:amount(d.deductions)??0};
}
export function salaryReviewPreview(review,raw){
 const salary=amount(raw);
 if(!review?.editable||salary==null||salary<=0||salary>1e9||Math.abs(salary*100-Math.round(salary*100))>0.0001)return null;
 const wages=review.days*salary/30,rawNet=Math.round((wages+review.travel+review.other-review.deductions)*100)/100;
 if(!Number.isFinite(wages)||rawNet<0)return null;
 try{return {wages:Math.round(wages*100)/100,net:entitlementRounding(rawNet).net}}catch{return null}
}
export function salaryReviewKey(leave,due){
 return JSON.stringify([leave?.id,leave?.revision,due?.id,due?.revision]);
}
