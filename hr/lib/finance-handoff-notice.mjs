// Compose an aggregate-only notice from exactly the confirmed finance handoff.
// Never infer a handoff from review status or use the pre-send salary snapshot.
import {canonicalCompany,companyDisplayName} from './modules.mjs';
const cents=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))&&Number(value)>=0?Math.round(Number(value)*100):null;
const money=value=>(value/100).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2})+' ريال';
const account=value=>String(value||'').trim().toLowerCase();
export function executiveWhatsAppPhone(value){
 let phone=String(value||'').trim().replace(/[+\s()-]/g,'').replace(/^00/,'');
 if(/^05[0-9]{8}$/.test(phone))phone='966'+phone.slice(1);
 return /^[1-9][0-9]{7,14}$/.test(phone)?phone:'';
}
// The editable recipient form must match the last server-confirmed version
// before any manual or automatic send can use it.
export function noticeRecipientDraftMatches(contacts,draft){
 if(!Array.isArray(contacts)||!Array.isArray(draft)||!contacts.length||contacts.length!==draft.length)return false;
 const roleName=role=>({executive:'المدير التنفيذي',projects_director:'مدير عام المشاريع',additional_recipient:'المستلم الإضافي'}[role]||'المستلم');
 const roles=new Set(contacts.map(c=>c.role));
 if(roles.size!==contacts.length||new Set(draft.map(c=>c.role)).size!==draft.length)return false;
 return contacts.every(c=>{
  const item=draft.find(r=>r.role===c.role),phone=executiveWhatsAppPhone(c.phone);
  const draftPhone=item?executiveWhatsAppPhone(item.phone):'';
  const samePhone=phone?phone===draftPhone:!draftPhone&&String(c.phone||'').trim().replace(/^\+/,'')===String(item?.phone||'').trim().replace(/^\+/,'');
  return Boolean(item&&samePhone&&String(c.name||roleName(c.role)).trim()===String(item.name||'').trim());
 });
}
export function financeHandoffNotice(rows,scope){return composeFinanceNotice(rows,scope,true);}
export function financeHandoffDraft(rows,scope){return composeFinanceNotice(rows,scope,false);}
function composeFinanceNotice(rows,scope,confirmed){
 if(!Array.isArray(rows)||!scope||!/^\d{4}-(0[1-9]|1[0-2])$/.test(scope.month)||!account(scope.actor)||!Array.isArray(scope.items)||!scope.items.length||new Set(scope.items.map(e=>e.id)).size!==scope.items.length)return '';
 const groups=new Map(),byId=new Map(rows.filter(r=>r.module==='payroll').map(r=>[r.id,r]));
 for(const selected of scope.items){
  const r=byId.get(selected.id),d=r?.data||{};
  if(!r||r.company!==selected.company||d.batch_id!==selected.batchId||d.month!==scope.month||d.excluded||d._deleted||d._archived||d.paid_at||r.status==='paid'||d.individual_finance_approved_at)return '';
  if(confirmed){
   if(Number(r.revision)!==selected.revision+1||Number(d.individual_finance_revision)!==Number(r.revision)||!d.individual_finance_sent_at||account(d.individual_finance_sent_by)!==account(scope.actor))return '';
  }else if(Number(r.revision)!==selected.revision||!d.projects_basket_approved_at||Number(d.projects_basket_revision)!==Number(r.revision)||d.individual_finance_sent_at)return '';
  const bank=cents(d.bank_amount),cash=cents(d.cash_amount),net=cents(d.net);
  if([bank,cash,net].some(v=>v===null||!Number.isSafeInteger(v))||bank+cash!==net)return '';
  const company=canonicalCompany(r.company);
  if(!company)return '';
  const total=groups.get(company)||{bank:0,cash:0};total.bank+=bank;total.cash+=cash;groups.set(company,total);
 }
 const lines=[confirmed?'*إشعار اعتماد وإحالة الرواتب للمالية*':'*معاينة مسير الرواتب المعتمدة – قبل الإحالة للمالية*','شهر '+scope.month,''];
 let bank=0,cash=0;
 for(const [company,total] of groups){bank+=total.bank;cash+=total.cash;lines.push('*'+companyDisplayName(company)+'*','• بنكي: '+money(total.bank),'• نقدي: '+money(total.cash),'• الإجمالي: '+money(total.bank+total.cash),'');}
 lines.push('*الإجمالي العام*','• بنكي: '+money(bank),'• نقدي: '+money(cash),'• الإجمالي: '+money(bank+cash),'',confirmed?'✅ تم الاعتماد والإحالة للمالية.':'لم تتم الإحالة للمالية بعد.','للعلم والإحاطة.');
 return lines.join('\n');
}
