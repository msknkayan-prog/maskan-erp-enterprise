// Read-only projection, matching the server's newly approved payout rule.
const cents=v=>Math.round(Number(v||0)*100);
export function projectedPayrollPayout(row,batch){
 const d=row?.data||{};
 if((batch&&!['draft','manager_review','projects_review'].includes(batch.status))||row?.status==='paid'||d.paid_at||d.excluded||d._deleted||d._archived||d.individual_finance_sent_at||d.individual_finance_approved_at||d.projects_basket_approved_at||d.payout_rounding||!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(d.month||''))||d.month<'2026-12'||!['net','bank_amount','cash_amount'].every(k=>d[k]!=null&&d[k]!==''&&Number.isFinite(Number(d[k]))&&Number(d[k])>=0))return d;
 const net=cents(d.net),bank=cents(d.bank_amount),cash=cents(d.cash_amount);
 if(net!==bank+cash)return d;
 const whole=Math.round(net/100),wholeBank=Math.min(whole,Math.round(bank/100)),wholeCash=whole-wholeBank;
 return {...d,net:whole,bank_amount:wholeBank,cash_amount:wholeCash};
}
export function projectedPayrollRow(row,batch){const data=projectedPayrollPayout(row,batch);return data===row.data?row:{...row,data};}
export function formatPayrollPayout(value,locale='ar-SA'){
 if(value===null||value===undefined||value===''||!Number.isFinite(Number(value)))return '—';
 return Number(value).toLocaleString(locale,{minimumFractionDigits:0,maximumFractionDigits:2});
}
