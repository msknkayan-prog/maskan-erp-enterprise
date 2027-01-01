// @ts-nocheck
'use client';
import {useState,useMemo} from 'react';
import {unifiedDuesGroups,unifiedDuesExport,unifiedEntitlementPeriod,unifiedDuesTakenDays} from '../lib/unified-leave-dues.mjs';
const fmt=v=>v==null||v===''?'—':Number(v).toLocaleString('ar-SA',{maximumFractionDigits:2});
const labels={all:'جميع الحالات',work:'تحتاج إجرائي',prepare:'إعداد المستحقات',returned:'معادة للمراجعة',finance:'لدى المالية',approved:'معتمدة للصرف',paid:'تم الصرف',review:'مراجعة الأجور',balance:'رصيد محفوظ',closed:'موثّقة / مغلقة'};
const kindLabels={year:'رصيد سنة الاستحقاق',reconciliation:'توثيق الأجور',preparation:'طلب إجازة',statement:'بيان مستحقات'};
function DateRange({value}){
 const dates=String(value||'').split(' — ');
 return dates.length===2?<div className="unified-dues-dates" dir="ltr"><bdi>{dates[0]}</bdi><span aria-hidden="true">–</span><bdi>{dates[1]}</bdi></div>:<bdi dir="ltr">{value||'—'}</bdi>;
}
function MetricPair({items}){
 return <dl className="unified-dues-metric">{items.map(([label,value,highlight])=><div key={label} className={highlight?'unified-dues-metric-total':''}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
function SalaryCell({entry:e,saving}){
 const r=e.salaryReview;
 if(!r?.editable)return <div className="ud-salary-read"><strong>{fmt(e.salaryBasis)}</strong>{e.salarySource&&e.salarySource!=='—'&&<small>{e.salarySource}</small>}</div>;
 return <div className="ud-salary-edit"><input type="number" inputMode="decimal" min="0.01" max="1000000000" step="0.01" value={r.value} disabled={saving} aria-label={'راتب الاحتساب '+e.reference} aria-invalid={!r.preview} onChange={ev=>r.onChange(ev.target.value)}/><small>{r.changed?'معاينة؛ تحفظ مع البيان':e.salarySource}</small>{r.changed&&<button type="button" disabled={saving} onClick={r.onReset}>استعادة</button>}{!r.preview&&<small className="ud-salary-error">راجع الراتب ومبلغ الخصومات</small>}</div>;
}
function AmountCell({entry:e}){
 if(e.kind==='reconciliation')return <div className="ud-salary-read"><strong>{e.verifiedWages!=null?fmt(e.verifiedWages)+' ر.س':'لم يوثّق مبلغ الأجور'}</strong><small>{e.verifiedWages!=null?'مبلغ موثّق سابقًا — لا صرف جديد':'مراجعة إثبات الصرف؛ ليس بيانًا ماليًا'}</small></div>;
 if(e.kind==='year'){
  const p=e.yearWageEstimate;
  return <div className={p?.wages!=null?'ud-amount-preview':''}><MetricPair items={[[ 'التذكرة',e.ticketValue!=null?fmt(e.ticketValue):e.ticketLabel||'—',false],['أجور تقديرية',p?.wages!=null?fmt(p.wages):'—',true]]}/><small>{e.days>0?(p?.wages!=null?'تقديري قبل التذكرة — يحتاج اعتماد':'راجع راتب الأشهر وإثبات عدم الصرف'):(e.ticketLabel&&e.ticketLabel!=='—'?'التذكرة تحدد عند إعداد البيان':'رصيد محفوظ؛ لا صرف عن أيام غير مستخدمة')}</small></div>;
 }
 const r=e.salaryReview,p=r?.preview,preview=Boolean(p&&(e.net==null||r.changed||Number(e.net)!==p.net));
 const items=[...(p?[['أجر الأيام',fmt(p.wages),false]]:[]),['التذكرة',e.ticketValue!=null?fmt(e.ticketValue):e.ticketLabel||'—',false],[preview?'صافي متوقع':'الصافي',preview?fmt(p.net):fmt(e.net),true]];
 return <div className={preview?'ud-amount-preview':''}><MetricPair items={items}/>{preview&&<small>{e.net!=null?'صافي البيان المحفوظ: '+fmt(e.net):'قبل إضافة التذكرة والإضافات'}</small>}</div>;
}
export default function UnifiedLeaveDues({entries,initialFilter,search,onSearch,saving,canExport,canPrint,onExport,onPrint,onNew,onTemplate,batchControls}){
 const [filter,setFilter]=useState(initialFilter||'all'),[expanded,setExpanded]=useState({});
 const groups=useMemo(()=>unifiedDuesGroups(entries,filter,search),[entries,filter,search]);
 const count=groups.reduce((s,g)=>s+g.entries.length,0),show=g=>expanded[g.key]??true;
 const counts=useMemo(()=>Object.fromEntries(Object.keys(labels).map(key=>[key,unifiedDuesGroups(entries,key,search).reduce((n,g)=>n+g.entries.length,0)])),[entries,search]);
 return <section className="panel records unified-dues" dir="rtl" aria-label="سجل مستحقات الإجازات الموحد">
  <div className="panel-head"><h2>سجل مستحقات الإجازات الموحد</h2><div className="unified-dues-count"><strong>{groups.length}</strong> موظف <i aria-hidden="true"/> <strong>{count}</strong> بند</div></div>
  <div className="unified-dues-toolbar">
   <div className="unified-dues-filters"><label className="unified-dues-search"><span>البحث</span><input type="search" aria-label="بحث في سجل المستحقات الموحد" placeholder="اسم الموظف، الرقم، السنة أو رقم البيان" value={search} onChange={e=>onSearch(e.target.value)}/></label>
   <label className="unified-dues-filter"><span>الحالة</span><select aria-label="تصفية حالة المستحقات" value={filter} onChange={e=>setFilter(e.target.value)}>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label} ({counts[key]})</option>)}</select></label>
   <div className="unified-dues-display-controls"><button type="button" disabled={!count} onClick={()=>setExpanded(p=>({...p,...Object.fromEntries(groups.map(g=>[g.key,true]))}))}>＋ فتح الكل</button><button type="button" disabled={!count} onClick={()=>setExpanded(p=>({...p,...Object.fromEntries(groups.map(g=>[g.key,false]))}))}>− إغلاق الكل</button></div></div>
   {(onNew||canExport||canPrint||onTemplate)&&<div className="unified-dues-tools">{onNew&&<button type="button" className="primary" disabled={saving} onClick={onNew}>＋ إضافة بيان مستحقات</button>}{canExport&&<button type="button" disabled={!count} onClick={()=>onExport(unifiedDuesExport(groups))}>تصدير Excel</button>}{canPrint&&<button type="button" disabled={!count} onClick={()=>onPrint(unifiedDuesExport(groups))}>طباعة السجل</button>}{onTemplate&&<button type="button" onClick={onTemplate}>قالب Excel</button>}</div>}
  </div>
  <div className="table-wrap unified-dues-scroll" role="region" aria-label="جدول المستحقات" tabIndex={0}><table className="unified-dues-table">
   <colgroup><col className="ud-col-reference"/><col className="ud-col-year"/><col className="ud-col-days"/><col className="ud-col-salary"/><col className="ud-col-money"/><col className="ud-col-status"/><col className="ud-col-action"/></colgroup>
   <thead><tr><th scope="col">الطلب / البيان</th><th scope="col">سنة الاستحقاق</th><th scope="col">الأيام</th><th scope="col">راتب الاحتساب (ر.س)</th><th scope="col">المستحقات (ر.س)</th><th scope="col">الحالة والتسوية</th><th scope="col">الإجراء</th></tr></thead>
   {groups.map(g=>{const isOpen=show(g),controls=batchControls?.(g);return <tbody key={g.key} className="unified-dues-employee"><tr className="unified-dues-group"><th colSpan={7} scope="rowgroup"><div className="unified-dues-groupbar">
    <button className="unified-dues-toggle" type="button" aria-expanded={isOpen} aria-label={(isOpen?'إغلاق ':'فتح ')+g.name} onClick={()=>setExpanded(p=>({...p,[g.key]:!(p[g.key]??true)}))}>{isOpen?'−':'+'}</button>
    <div className="unified-dues-identity"><strong>{g.name}</strong><span><bdi dir="ltr">{g.code||'—'}</bdi><i aria-hidden="true"/> {g.company}</span></div><span className="unified-dues-items">{g.entries.length} بند</span>{controls&&<div className="unified-dues-batch">{controls}</div>}
   </div></th></tr>
    {isOpen&&g.entries.map((e,index)=><tr key={e.key} className={'unified-dues-row '+(index%2?'ud-alt':'')+(index>0&&g.entries[index-1].year!==e.year?' ud-year-start':'')} data-kind={e.kind}>
     <td className="ud-reference"><div className={'unified-dues-kind kind-'+e.kind}>{kindLabels[e.kind]||e.kind}</div><strong className="ud-document">{String(e.reference||'—').split(' / ').map((ref,i)=><bdi key={i}>{ref}</bdi>)}</strong>{e.period&&<div className="ud-period"><DateRange value={e.period}/></div>}{e.details&&<div className="ud-document-details">{e.details}</div>}</td>
     <td className="ud-year"><DateRange value={unifiedEntitlementPeriod(e)}/></td>
     <td className="ud-days">{e.kind==='reconciliation'?<MetricPair items={[[ 'مأخوذة',fmt(unifiedDuesTakenDays(e)),true],['صرف جديد','—',false]]}/>:<MetricPair items={[[ 'الرصيد',fmt(e.balance),false],[e.kind==='statement'?'أيام البيان':'للمراجعة',e.salaryReview?.editable?fmt(e.salaryReview.days):fmt(e.days),true]]}/>}</td>
     <td className="ud-salary"><SalaryCell entry={e} saving={saving}/></td>
     <td className="ud-money"><AmountCell entry={e}/></td>
     <td className="ud-status"><span className={'unified-dues-state stage-'+(e.stage||'balance')}>{e.duesState||labels[e.stage]||'—'}</span>{e.annualState&&e.annualState!=='—'&&e.annualState!==e.duesState&&<small className="ud-annual-summary">{e.annualState}</small>}{e.reason&&<small className="unified-dues-reason">{e.stage==='returned'?'سبب الإعادة: '+e.reason:e.reason}</small>}</td>
     <td className="ud-action"><div className="unified-dues-actions">{e.actions||<span className="ud-empty">—</span>}</div></td>
    </tr>)}
   </tbody>})}
   {!groups.length&&<tbody><tr><td className="unified-dues-empty" colSpan={7}>لا توجد بيانات مطابقة للحالة والبحث المحددين.</td></tr></tbody>}
  </table></div><div className="footnote unified-dues-footnote">الراتب المعدّل هنا يخص بيان الإجازة فقط. الصافي المتوقع معاينة تُحفظ عند إعداد البيان، ولا تغيّر راتب الموظف. الأيام المأخوذة للتوثيق تختلف عن أيام المطالبة المالية. الأرصدة المحفوظة ليست مبالغ واجبة الصرف تلقائيًا؛ المحال والمصروف لا يعاد احتسابه.</div>
 </section>
}
