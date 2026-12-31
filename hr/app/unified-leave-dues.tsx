// @ts-nocheck
'use client';
import {useState,useMemo} from 'react';
import {unifiedDuesGroups,unifiedDuesExport} from '../lib/unified-leave-dues.mjs';
const fmt=v=>v==null||v===''?'—':Number(v).toLocaleString('ar-SA',{maximumFractionDigits:2});
const labels={all:'جميع الحالات',work:'تحتاج إجرائي',prepare:'إعداد المستحقات',returned:'معادة للمراجعة',finance:'لدى المالية',approved:'معتمدة للصرف',paid:'تم الصرف',review:'مراجعة الأجور',balance:'رصيد محفوظ',closed:'موثّقة / مغلقة'};
const colors={prepare:'#f9efd9',returned:'#fbe3df',finance:'#f9efd9',approved:'#e2f2e8',paid:'#dcefe4',review:'#fbe3df',balance:'#f0f1f2',closed:'#e2f2e8'};
export default function UnifiedLeaveDues({entries,initialFilter,search,onSearch,saving,canExport,canPrint,onExport,onPrint,onNew,onTemplate,batchControls}){
 const [filter,setFilter]=useState(initialFilter||'all'),[expanded,setExpanded]=useState({});
 const groups=useMemo(()=>unifiedDuesGroups(entries,filter,search),[entries,filter,search]);
 const count=groups.reduce((s,g)=>s+g.entries.length,0),show=g=>expanded[g.key]??true;
 const counts=Object.fromEntries(Object.keys(labels).map(key=>[key,unifiedDuesGroups(entries,key,search).reduce((n,g)=>n+g.entries.length,0)]));
 return <section className="panel records unified-dues" dir="rtl" aria-label="سجل مستحقات الإجازات الموحد">
  <div className="panel-head"><h2>سجل مستحقات الإجازات الموحد</h2><span>{groups.length} موظف · {count} بند</span></div>
  <div className="unified-dues-toolbar"><input type="search" aria-label="بحث في سجل المستحقات الموحد" placeholder="اسم الموظف، الرقم، السنة أو رقم البيان" value={search} onChange={e=>onSearch(e.target.value)}/><select aria-label="تصفية حالة المستحقات" value={filter} onChange={e=>setFilter(e.target.value)}>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label} ({counts[key]})</option>)}</select><button type="button" onClick={()=>setExpanded(Object.fromEntries(groups.map(g=>[g.key,true])))}>＋ فتح الكل</button><button type="button" onClick={()=>setExpanded(Object.fromEntries(groups.map(g=>[g.key,false])))}>− إغلاق الكل</button><div className="unified-dues-tools">{onNew&&<button type="button" className="primary" disabled={saving} onClick={onNew}>＋ إضافة بيان مستحقات</button>}{canExport&&<button type="button" disabled={!count} onClick={()=>onExport(unifiedDuesExport(groups))}>تصدير Excel</button>}{canPrint&&<button type="button" disabled={!count} onClick={()=>onPrint(unifiedDuesExport(groups))}>طباعة السجل</button>}{onTemplate&&<button type="button" onClick={onTemplate}>قالب Excel</button>}</div></div>
  <div className="table-wrap"><table><thead><tr><th>الشركة / الموظف</th><th>سنة الاستحقاق</th><th>الطلب / البيان</th><th>الرصيد المحفوظ</th><th>أيام المستحقات</th><th>التذكرة (ر.س)</th><th>صافي البيان (ر.س)</th><th>تسوية السنة</th><th>حالة البيان</th><th>الإجراء</th></tr></thead>
   {groups.map(g=><tbody key={g.key}><tr className="unified-dues-group"><td colSpan={10}><div className="unified-dues-groupbar"><button type="button" aria-expanded={show(g)} aria-label={(show(g)?'إغلاق ':'فتح ')+g.name} onClick={()=>setExpanded(p=>({...p,[g.key]:!show(g)}))}>{show(g)?'−':'+'}</button><strong>{g.name}</strong><span>{g.code||'—'} · {g.company} · {g.entries.length} بند</span>{batchControls?.(g)}</div></td></tr>
    {show(g)&&g.entries.map(e=><tr key={e.key}><td><span className="unified-dues-sub">↳ {e.kind==='year'?'سنة الاستحقاق':e.kind==='reconciliation'?'توثيق الأجور':e.kind==='preparation'?'طلب إجازة':'بيان مستحقات'}</span></td><td dir="ltr">{e.year||'—'}{e.from&&<small>{e.from} – {e.year}</small>}</td><td>{e.reference||'—'}{e.period&&<small dir="ltr">{e.period}</small>}{e.details}</td><td>{fmt(e.balance)}</td><td>{fmt(e.days)}</td><td>{e.ticketValue!=null?fmt(e.ticketValue):e.ticketLabel||'—'}</td><td><strong>{fmt(e.net)}</strong></td><td>{e.annualState||'—'}</td><td><span className="unified-dues-state" style={{background:colors[e.stage]||'#f0f1f2'}}>{e.duesState||labels[e.stage]||'—'}</span>{e.reason&&<small className="unified-dues-reason">{e.stage==='returned'?'سبب الإعادة: '+e.reason:e.reason}</small>}</td><td><div className="unified-dues-actions">{e.actions||<span>—</span>}</div></td></tr>)}
   </tbody>)}
   {!groups.length&&<tbody><tr><td colSpan={10} style={{textAlign:'center',padding:24}}>لا توجد بيانات مطابقة للحالة والبحث المحددين.</td></tr></tbody>}
  </table></div><div className="footnote">الرصيد المحفوظ للموظف ليس مبلغًا واجب الصرف تلقائيًا. البيانات المحالة والمصروفة تعرض حسب حالتها دون تكرار أو إعادة احتساب.</div>
 </section>
}
