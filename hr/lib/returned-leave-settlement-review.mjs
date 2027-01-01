import {isFinanceReturnedLeaveDues} from './leave-dues-payment.mjs';
import {entitlementRounding} from './financial-entitlement-rounding.mjs';
export const isReturnedBalanceSettlement=row=>isFinanceReturnedLeaveDues(row)&&row.data?.source==='balance_settlement';
export function returnedBalanceReviewPlan(row){
 if(!isReturnedBalanceSettlement(row))return null;
 const d=row.data,days=Number(d.days||0),salary=Number(d.salary_basis||0),fare=Number(d.travel_amount||0),count=Number(d.ticket_count||0),year=d.settlement_year||'';
 const legacy=days>0||Number(d.other_amount||0)!==0||Number(d.deductions||0)!==0;
 const validTicket=count===1&&/^\d{4}-\d{2}-\d{2}$/.test(year)&&Array.isArray(d.ticket_years)&&d.ticket_years.length===1&&d.ticket_years[0]===year;
 return {days,salary,fare,count,year,legacy,validTicket,previousNet:Number(d.net||0),previousWages:Math.round(days*salary/30*100)/100,returnReason:d.dues_approval?.finance_return_reason||'لم يسجل سبب الإعادة'};
}
export function returnedBalanceReviewChanges(row,{fare,description='',reason='',preserveDays=false}={}){
 const plan=returnedBalanceReviewPlan(row);
 if(!plan)throw Error('هذا البيان ليس تسوية سنة معادة قابلة للمراجعة');
 if(!plan.validTicket)throw Error('سنة التذكرة أو عددها غير موثق؛ راجع سجل الاستحقاق قبل الإحالة');
 if(plan.legacy&&preserveDays!==true)throw Error('أكد حفظ الأيام غير المستخدمة وعدم إعادة إدراج أجورها في تسوية التذكرة');
 if(fare==null||typeof fare==='boolean'||String(fare).trim()===''||!Number.isFinite(Number(fare))||Number(fare)<0||Number(fare)>1e9||Math.abs(Number(fare)*100-Math.round(Number(fare)*100))>0.00001)throw Error('أدخل قيمة تذكرة صحيحة بالريال');
 const ticketDescription=String(description||'').trim(),note=String(reason||'').trim();
 if(!note||note.length>1000)throw Error('أدخل سبب إعادة الإحالة (حتى 1000 حرف)');
 if(ticketDescription.length>4000)throw Error('بيان التذكرة يتجاوز 4000 حرف');
 if(Number(fare)===0&&!ticketDescription)throw Error('وضح تسليم التذكرة مباشرة إذا كانت قيمتها صفرًا');
 const travel_amount=Math.round(Number(fare)*100)/100;
 return {settlement_year:plan.year,salary_basis:0,travel_amount,ticket_description:ticketDescription,reason:note,expected_days:0,expected_tickets:1,returned_dues_id:row.id,returned_dues_revision:row.revision,confirm_preserve_days:preserveDays===true,...entitlementRounding(travel_amount)};
}
