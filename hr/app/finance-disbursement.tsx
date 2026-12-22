// @ts-nocheck
'use client';
import {useState} from 'react';
import {financeDisbursementGroups} from '../lib/finance-disbursement.mjs';
import {formatPayrollPayout} from '../lib/payroll-payout-rounding.mjs';
const financeMoney=c=>formatPayrollPayout(Number(c)/100,'en-US');
export default function FinanceDisbursementWorkspace({rows,identity,employeeFor,approved,eligible,saving,progress,canPrint,onApprove,onApproveGroup,onPrint,onRecord,onReturn}){
 const [mode,setMode]=useState('bank'),[company,setCompany]=useState('');
 const options={identity,employeeFor,approved,eligible};
 const bank=financeDisbursementGroups(rows,'bank',options),cash=financeDisbursementGroups(rows,'cash',options);
 const groups=mode==='bank'?bank:cash,shown=company?groups.filter(g=>g.company===company):groups;
 const companies=[...new Map([...bank,...cash].map(g=>[g.company,g.name])).entries()];
 const sum=groups=>financeMoney(groups.reduce((n,g)=>n+g.total,0));
 return <div dir="rtl" className="finance-disbursement-workspace">
 <div className="payroll-own-summary"><div><small>إجمالي التحويل البنكي</small><strong>{sum(bank)} ر.س</strong></div><div><small>إجمالي الكاش</small><strong>{sum(cash)} ر.س</strong></div><div><small>الشركات المحالة</small><strong>{companies.length}</strong></div></div>
 <div style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'end',margin:'12px 0'}}><button type="button" className={mode==='bank'?'primary':''} aria-pressed={mode==='bank'} disabled={saving} onClick={()=>setMode('bank')}>التحويل البنكي</button><button type="button" className={mode==='cash'?'primary':''} aria-pressed={mode==='cash'} disabled={saving} onClick={()=>setMode('cash')}>الصرف النقدي (كاش)</button><label>الشركة<select value={company} disabled={saving} onChange={e=>setCompany(e.target.value)}><option value="">جميع الشركات</option>{companies.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label></div>
 <small>اعتماد الراتب يتم مرة واحدة؛ الموظف ذو الراتب المختلط يظهر في الكشفين بمبلغ كل طريقة فقط. لا تسجل «تم صرف كامل الراتب» قبل تسليم الجزأين فعليًا.</small>
 {progress&&<p role="status">جارٍ اعتماد الصرف: {progress.done} من {progress.total} · {progress.failed} تعذر</p>}
 {shown.map(group=>{const pending=group.items.filter(i=>i.canApprove),ready=group.items.filter(i=>i.approved),missing=mode==='bank'?group.items.filter(i=>i.valid&&!i.iban):[];return <section key={group.company} style={{border:'1px solid #d8dfd9',borderRadius:10,padding:12,margin:'14px 0'}}>
 <div style={{display:'flex',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}><div><h3>{group.name}</h3><small>{group.items.length} موظفًا · {mode==='bank'?'تحويل بنكي':'صرف نقدي'}</small></div><strong>{financeMoney(group.total)} ر.س</strong></div>
 <div style={{display:'flex',flexWrap:'wrap',gap:8,margin:'10px 0'}}><button type="button" className="primary" disabled={saving||!pending.length} onClick={()=>onApproveGroup(pending.map(i=>i.row))}>اعتماد صرف رواتب المجموعة ({pending.length})</button>{canPrint&&<><button type="button" disabled={saving} onClick={()=>onPrint(group,mode,false)}>طباعة كشف المراجعة</button><button type="button" disabled={saving||!ready.length} className="primary" onClick={()=>onPrint(group,mode,true)}>{mode==='bank'?'طباعة كشف التحويل المعتمد':'طباعة كشف الكاش المعتمد'} ({ready.length})</button></>}</div>
 <small>المعتمد لهذه الطريقة: {financeMoney(group.approvedTotal)} ر.س · المكتمل بيانات الصرف: {financeMoney(group.executableTotal)} ر.س</small>{missing.length>0&&<p role="alert" style={{color:'#a44925'}}>عدد {missing.length} موظفًا بلا آيبان سعودي صالح. سيظهر الموظفون المعتمدون في كشف التحويل بمبالغهم كاملة وخانة حساب فارغة لاستكمالها قبل التحويل.</p>}
 <div className="table-wrap"><table style={{minWidth:mode==='bank'?1050:750}}><thead><tr><th>م</th><th>الموظف / الرقم الوظيفي</th>{mode==='bank'&&<><th>البنك</th><th>الآيبان</th></>}<th>مبلغ {mode==='bank'?'التحويل':'الكاش'} (ر.س)</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{group.items.map((item,i)=><tr key={item.row.id}><td>{i+1}</td><td><strong>{item.name}</strong><small style={{display:'block'}}>{item.number||'—'}{item.mixed?' · صرف مختلط':''}</small></td>{mode==='bank'&&<><td>{item.bankName||'—'}</td><td dir="ltr">{item.iban||'غير متاح / غير صالح'}</td></>}<td dir="ltr" style={{fontVariantNumeric:'tabular-nums'}}>{item.valid?financeMoney(item.amount):'—'}</td><td>{!item.valid?'توزيع غير مطابق':item.approved?'معتمد للصرف':item.canApprove?'بانتظار الاعتماد':'يتطلب مراجعة'}</td><td><div style={{display:'flex',gap:5,flexWrap:'wrap'}}>{item.canApprove&&<button type="button" disabled={saving} onClick={()=>onApprove(item.row)}>اعتماد الصرف</button>}{item.approved&&<button type="button" disabled={saving} onClick={()=>onRecord(item.row)}>توثيق صرف كامل الراتب</button>}<button type="button" disabled={saving} onClick={()=>onReturn(item.row)}>إعادة للمراجعة</button></div></td></tr>)}</tbody></table></div>
 </section>})}{!shown.length&&<p>لا توجد رواتب محالة بهذه الطريقة ضمن نطاق الشركة والشهر.</p>}
 </div>;
}
