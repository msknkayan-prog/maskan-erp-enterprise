// @ts-nocheck
'use client';
import {useEffect,useMemo,useState} from 'react';
import {groupImportedContracts,contractImportColumns,sourceRowKey} from '../lib/client-contract-import-review.mjs';
const field=(row,index)=>row.source_values?.[contractImportColumns[index]];
const fmt=(value,index)=>{
 if(value===null||value===undefined||value==='')return 'غير مسجل';
 if(typeof value==='number'){
  if([14,26].includes(index))return (value*100).toLocaleString('ar-SA',{maximumFractionDigits:4})+'%';
  return value.toLocaleString('ar-SA',{maximumFractionDigits:8});
 }
 return String(value);
};
function ImportedDetails({row,alias=false}){
 return <div style={{margin:'10px 0',padding:12,border:'1px solid #d9d2bb',borderRadius:8}}>
  <strong>{alias?'اسم بديل محفوظ — لا يضاف كعقد مستقل':'سجل المصدر'} · الصف {row.source_row}</strong>
  <ul style={{margin:'8px 0',paddingInlineStart:24}}>{(row.review_reasons||[]).map(reason=><li key={reason}>{reason}</li>)}</ul>
  <div className="cf-table" style={{overflowX:'auto'}}><table><thead><tr><th>الحقل الأصلي في الملف</th><th>القيمة كما وردت</th></tr></thead><tbody>{contractImportColumns.map((name,i)=><tr key={name}><td>{name}</td><td style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{fmt(row.source_values?.[name],i)}</td></tr>)}</tbody></table></div>
 </div>;
}
export default function ContractImportReview({rows,loading=false,error='',onReload,company,profiles=[]}){
 const [open,setOpen]=useState(true),[query,setQuery]=useState(''),[filter,setFilter]=useState(''),[limit,setLimit]=useState(50),[selected,setSelected]=useState('');
 useEffect(()=>{setLimit(50);setSelected('')},[company,query,filter]);
 const scoped=useMemo(()=>rows.filter(row=>!company||row.company===company),[rows,company]);
 const projects=useMemo(()=>new Map(profiles.filter(p=>p.module==='projects'&&!p.data?._deleted&&!p.data?._archived).map(p=>[String(p.id),p])),[profiles]);
 const groups=useMemo(()=>groupImportedContracts(scoped).map(g=>({...g,name:g.project_record_ids.map(id=>projects.get(String(id))?.data?.name).find(Boolean)||g.project_name,codes:g.project_record_ids.map(id=>projects.get(String(id))?.code).filter(Boolean)})),[scoped,projects]);
 const reasons=group=>group.entries.flatMap(row=>[row,...row.aliases].flatMap(r=>r.review_reasons||[]));
 const filtered=groups.filter(g=>{
  const term=query.trim().toLowerCase();
  const blob=[g.name,g.company,...g.codes,...g.entries.flatMap(r=>[r,...r.aliases].flatMap(x=>[x.customer,x.source_contract_no,...Object.values(x.source_values||{})]))].join(' ').toLowerCase();
  const why=reasons(g);
  return (!term||blob.includes(term))&&(!filter||why.some(r=>r.includes(filter)));
 });
 const mainCount=scoped.filter(r=>r.alias_of_row==null).length;
 return <section aria-label="العقود المستوردة قيد المراجعة" style={{border:'1px solid #d5cfbb',borderRadius:10,margin:'16px 0',overflow:'hidden'}}>
  <div className="cf-head"><div><h3>سجل العقود المستوردة — قيد استكمال البيانات {loading&&!rows.length?'': '('+mainCount+')'}</h3><small role="status">{loading&&!rows.length?'جارٍ تحميل سجل العقود من الملف…':groups.length+' مشروعًا مرتبطًا · '+scoped.length+' صفًا محفوظًا من الملف'}</small></div><div className="cf-actions"><button type="button" disabled={loading} onClick={onReload}>تحديث العقود المستوردة</button><button type="button" onClick={()=>setOpen(v=>!v)}>{open?'طي السجل':'عرض السجل'}</button></div></div>
  {open&&<div style={{padding:12}}>
  <div className="cf-alert" role="note">البيانات أدناه محفوظة من الملف للمراجعة؛ لا تدخل في الذمم أو المطالبات أو سندات الاستلام حتى استكمال البيانات والتحقق من الأرصدة. لم تتغير تخصيصات المشاريع والموظفين.</div>
  {error&&<div role="alert" className="cf-alert">{error} <button type="button" onClick={onReload} disabled={loading}>إعادة المحاولة</button></div>}
  {loading&&!rows.length?<p role="status">جارٍ تحميل العقود المستوردة…</p>:!scoped.length&&!error?<div className="cf-empty">لا توجد سجلات مستوردة ضمن نطاق الشركة والصلاحيات المحددة.</div>:null}
  {scoped.length>0&&<>
  <div className="cf-controls"><label>بحث في السجل المستورد<input type="search" placeholder="العميل أو المشروع أو رقم العقد" value={query} onChange={e=>setQuery(e.target.value)}/></label><label>سبب المراجعة<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">جميع السجلات</option><option value="رقم العقد غير مسجل">رقم العقد مفقود</option><option value="رقم العقد مكرر">رقم عقد مكرر</option><option value="رقم العقد في الملف يختلف">اختلاف الرقم عن المشروع</option><option value="الرصيد الافتتاحي">الرصيد الافتتاحي</option><option value="يتجاوز">مبلغ يحتاج تسوية</option><option value="عقد مؤرشف">عقد قائم مؤرشف</option><option value="عدة رموز">تعدد رموز التخصيص</option></select></label><button type="button" onClick={()=>{setQuery('');setFilter('')}}>مسح الفلاتر</button><span>{filtered.length} مشروعًا مطابقًا</span></div>
  <div className="cf-table" style={{overflow:'auto',maxHeight:560}}><table style={{minWidth:1200}}><thead style={{position:'sticky',top:0,zIndex:1}}><tr>{['المشروع المعتمد','الشركة المنفذة','اسم العميل','رقم العقد في الملف','قيمة المشروع قبل الضريبة','إجمالي العقد شامل الضريبة','المبلغ الواصل','المتبقي في الملف','حالة المراجعة','الإجراء'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
  {filtered.slice(0,limit).map(group=><ReactFragment key={group.key} group={group} selected={selected} setSelected={setSelected}/>)}
  {!filtered.length&&<tr><td colSpan={10}>لا توجد سجلات مطابقة.</td></tr>}
  </tbody></table></div>
  {filtered.length>limit&&<button type="button" onClick={()=>setLimit(v=>v+50)}>عرض المزيد ({Math.min(limit,filtered.length)} من {filtered.length})</button>}
  </>}
  </div>}
 </section>;
}
function ReactFragment({group,selected,setSelected}){
 const entries=group.entries;
 const aliasCount=entries.reduce((n,r)=>n+r.aliases.length,0);
 const separate=(index)=>entries.map(r=>fmt(field(r,index),index)).join(' / ');
 const selectedHere=selected===group.key;
 return <><tr>
 <td><strong>{group.name}</strong><div><small>{group.codes.length?group.codes.join(' · '):'مرتبط بمعرّف المشروع المعتمد'}{entries.length>1?' · عدة سجلات مصدر تحتاج تحققًا':''}</small></div></td>
 <td>{group.company}</td><td>{[...new Set(entries.map(r=>r.customer))].join(' / ')}</td><td>{entries.map(r=>r.source_contract_no||'غير مسجل').join(' / ')}</td>
 <td>{separate(10)}</td><td>{separate(11)}</td><td>{separate(12)}</td><td>{separate(13)}</td>
 <td>بانتظار المراجعة{aliasCount>0&&<small> · {aliasCount} اسم بديل</small>}</td><td><button type="button" onClick={()=>setSelected(selectedHere?'':group.key)}>{selectedHere?'إغلاق التفاصيل':'عرض جميع الحقول'}</button></td>
 </tr>{selectedHere&&<tr><td colSpan={10}>{entries.map(row=><div key={sourceRowKey(row)}><ImportedDetails row={row}/>{row.aliases.map(alias=><ImportedDetails key={sourceRowKey(alias)} row={alias} alias/>)}</div>)}</td></tr>}</>;
}
