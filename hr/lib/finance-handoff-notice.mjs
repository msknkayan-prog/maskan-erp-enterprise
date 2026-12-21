// Compose an aggregate-only notice from exactly the confirmed finance handoff.
// Never infer a handoff from review status or use the pre-send salary snapshot.
import {canonicalCompany,companyDisplayName} from './modules.mjs';
const cents=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))&&Number(value)>=0?Math.round(Number(value)*100):null;
const money=value=>(value/100).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2})+' ريال';
const account=value=>String(value||'').trim().toLowerCase();
export function financeHandoffNotice(rows,scope){
 if(!Array.isArray(rows)||!scope||!/^\d{4}-(0[1-9]|1[0-2])$/.test(scope.month)||!account(scope.actor)||!Array.isArray(scope.items)||!scope.items.length||new Set(scope.items.map(e=>e.id)).size!==scope.items.length)return '';
 const groups=new Map(),byId=new Map(rows.filter(r=>r.module==='payroll').map(r=>[r.id,r]));
 for(const selected of scope.items){
  const r=byId.get(selected.id),d=r?.data||{};
  if(!r||r.company!==selected.company||d.batch_id!==selected.batchId||d.month!==scope.month||Number(r.revision)!==selected.revision+1||Number(d.individual_finance_revision)!==Number(r.revision)||!d.individual_finance_sent_at||account(d.individual_finance_sent_by)!==account(scope.actor)||d.excluded||d._deleted||d._archived||d.paid_at||r.status==='paid'||d.individual_finance_approved_at)return '';
  const bank=cents(d.bank_amount),cash=cents(d.cash_amount),net=cents(d.net);
  if([bank,cash,net].some(v=>v===null||!Number.isSafeInteger(v))||bank+cash!==net)return '';
  const company=canonicalCompany(r.company);
  if(!company)return '';
  const total=groups.get(company)||{bank:0,cash:0};total.bank+=bank;total.cash+=cash;groups.set(company,total);
 }
 const lines=['*إشعار اعتماد وإحالة الرواتب للمالية*','شهر '+scope.month,''];
 let bank=0,cash=0;
 for(const [company,total] of groups){bank+=total.bank;cash+=total.cash;lines.push('*'+companyDisplayName(company)+'*','• بنكي: '+money(total.bank),'• نقدي: '+money(total.cash),'• الإجمالي: '+money(total.bank+total.cash),'');}
 lines.push('*الإجمالي العام*','• بنكي: '+money(bank),'• نقدي: '+money(cash),'• الإجمالي: '+money(bank+cash),'','✅ تم الاعتماد والإحالة للمالية.','للعلم والإحاطة.');
 return lines.join('\n');
}
