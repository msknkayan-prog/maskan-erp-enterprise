// @ts-nocheck
'use client';
import {useEffect,useState} from 'react';
import {financeWorkflowGroups} from '../lib/finance-disbursement.mjs';
import {canonicalCompany,companyDisplayName} from '../lib/modules.mjs';
import {executiveWhatsAppPhone} from '../lib/finance-handoff-notice.mjs';
import {financeSplitAmounts} from '../lib/finance-review.mjs';
import {unpaidPayrollRows} from '../lib/dashboard-follow-up.mjs';
import {formatPayrollPayout} from '../lib/payroll-payout-rounding.mjs';
const financeMoney=c=>formatPayrollPayout(Number(c)/100,'en-US');
const amount=(row,key)=>Math.round(Number(row.data[key])*100);
const sum=groups=>groups.reduce((n,g)=>n+g.total,0);
const cardStyle={border:'1px solid #d8dfd9',borderRadius:10,padding:12,margin:'14px 0'};
// Start collapsed and mount the detailed rows only after an explicit open.
// Native disclosure preserves keyboard access and does not alter approval state.
function StatementsDisclosure({title,count,total,countLabel='شركة',render}){
 const [expanded,setExpanded]=useState(false);
 return <details className="finance-statement-list" onToggle={e=>setExpanded(e.currentTarget.open)} style={{border:'1px solid #c9d8cf',borderRadius:12,margin:'12px 0'}}>
 <summary style={{background:'#234639',color:'white',borderRadius:10,padding:'13px 12px',cursor:'pointer',fontWeight:700}}><span>{title} ({count} {countLabel})</span><span style={{display:'block',fontSize:13,marginTop:4}}>الإجمالي: {financeMoney(total)} ر.س · {expanded?'إغلاق الكشوفات':'عرض الكشوفات'}</span></summary>
 {expanded&&<div style={{padding:'8px'}}>{render()}</div>}</details>;
}
function CompanyDisclosure({name,count,total,bank,cash,render}){
 const [expanded,setExpanded]=useState(false);
 const metrics=[['الموظفون',count],...(bank===undefined?[]:[['تحويل',financeMoney(bank)]]),...(cash===undefined?[]:[['كاش',financeMoney(cash)]]),['الإجمالي',financeMoney(total)]];
 return <details className="finance-company-statement" onToggle={e=>setExpanded(e.currentTarget.open)} style={{border:'1px solid #cad9ce',background:'#fff',borderRadius:10,margin:'8px 0',overflow:'hidden'}}>
 <summary style={{padding:'10px 12px',background:'#eaf1ec',color:'#234639',fontWeight:700,cursor:'pointer'}}><span>{name}</span><span style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,110px),1fr))',gap:'4px 10px',marginTop:6,fontSize:13}}>{metrics.map(([label,value])=><span key={label} style={{display:'flex',justifyContent:'space-between',gap:5,alignItems:'baseline'}}><small style={{color:'#52685b'}}>{label}</small><strong dir="ltr" style={{whiteSpace:'nowrap'}}>{value}</strong></span>)}</span></summary>
 {expanded&&<div className="finance-company-contents" style={{padding:10}}>{render()}</div>}</details>;
}
const CompactStatementStyles=()=> <style>{`
.finance-company-contents .table-wrap {overflow-x:auto;max-width:100%;margin-top:8px}
.finance-company-contents table th,.finance-company-contents table td{height:auto!important;min-height:0!important;padding:7px 9px!important;line-height:1.45!important;vertical-align:middle!important}
.finance-company-contents table tr{height:auto!important;min-height:0!important}
.finance-company-contents table button {min-height:34px!important;padding:6px 9px!important;line-height:1.35!important;font-size:13px!important;white-space:nowrap}
.finance-company-contents .table-wrap table td:first-child{min-width:145px}
.finance-statement-list summary:focus-visible,.finance-company-statement summary:focus-visible{outline:3px solid #b39a58;outline-offset:-3px}
`}</style>;
export default function FinanceDisbursementWorkspace({rows,paidRows=[],company='',identity,managerFor,employeeFor,approved,eligible,saving,progress,canPrint,onApprove,onApproveGroup,onPrint,onRecord,onReturn,onEdit,notice,onDismissNotice,onReceipt,onRegenerateNotice}){
 const [mode,setMode]=useState('review');
 const [edit,setEdit]=useState(null),[recipients,setRecipients]=useState({executive:'',projects:''});
 const [notified,setNotified]=useState([]),[opened,setOpened]=useState({executive:false,projects:false});
 const keyFor=row=>row.id+'@'+row.revision;
 const notifiedKeys=new Set(notified);
 const noticeValid=Boolean(notice?.approvalKeys?.length);
 useEffect(()=>{setOpened({executive:false,projects:false});},[notice]);
 const workflow=financeWorkflowGroups(rows,{identity,employeeFor,approved,eligible});
 const within=groups=>company?groups.filter(g=>g.company===company):groups;
 const review=within(workflow.review.review),execution=within(workflow.execution.review);
 const reviewBank=within(workflow.review.bank),reviewCash=within(workflow.review.cash);
 const bank=within(workflow.execution.bank),cash=within(workflow.execution.cash);
 const receivedCompanyCount=new Set([...review,...execution].map(g=>g.company)).size;
 const scopePaid=paidRows.filter(r=>!company||(canonicalCompany(r.company)||r.company)===company);
 const pendingRows=review.flatMap(g=>g.items.filter(i=>i.canApprove).map(i=>i.row));
 const reviewCount=review.reduce((n,g)=>n+g.items.length,0);
 const approvedRows=execution.flatMap(g=>g.items.map(i=>i.row));
 const blockedCount=reviewCount-pendingRows.length;
 const needsNotice=approvedRows.filter(row=>!notifiedKeys.has(keyFor(row)));
 const allNotified=group=>group.items.every(i=>notifiedKeys.has(keyFor(i.row)));
 const confirmNotice=()=>{if(!noticeValid||!opened.executive||!opened.projects)return;setNotified(previous=>[...new Set([...previous,...notice.approvalKeys])]);onDismissNotice();if(!reviewCount)setMode('execution');};
 const candidate=edit&&rows.find(r=>r.id===edit.id&&r.revision===edit.revision);
 let preview=null;if(candidate&&edit.bank.trim()!=='')try{preview=financeSplitAmounts(candidate.data,Math.round(Number(edit.bank)*100));}catch{}
 const printButtons=(g,bankGroups,cashGroups,execution)=>canPrint&&[['bank',bankGroups],['cash',cashGroups]].map(([method,groups])=>{const group=groups.find(x=>x.company===g.company);return group&&(!execution||allNotified(group))&&<button type="button" key={method} disabled={saving||Boolean(edit)} onClick={()=>onPrint(group,method,execution)}>طباعة كشف {method==='bank'?'التحويل البنكي':'الكاش'} {execution?'المعتمد':'للمراجعة'}</button>});
 const companyChannelTotal=(group,groups)=>groups.find(g=>g.company===group.company)?.total||0;
 const scopedUnpaid=unpaidPayrollRows(rows.filter(r=>!company||(canonicalCompany(r.company)||r.company)===company));
 const receivedBank=sum(reviewBank)+sum(bank),receivedCash=sum(reviewCash)+sum(cash),receivedTotal=sum(review)+sum(execution);
 return <div dir="rtl" className="finance-disbursement-workspace"><CompactStatementStyles/>
 <div className="payroll-own-summary" aria-label="إجماليات الرواتب المحالة للمالية وغير المصروفة"><div><small>إجمالي التحويل البنكي</small><strong>{financeMoney(receivedBank)} ر.س</strong></div><div><small>إجمالي الكاش</small><strong>{financeMoney(receivedCash)} ر.س</strong></div><div><small>إجمالي المبالغ غير المصروفة</small><strong>{financeMoney(receivedTotal)} ر.س</strong></div><div><small>الشركات</small><strong>{receivedCompanyCount}</strong></div></div>
 <nav className="payroll-workspace-tabs" aria-label="مراحل المراجعة المالية" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,165px),1fr))',gap:8,margin:'12px 0'}}>
 { [['review','سلة المراجعة',reviewCount],['execution','المعتمد للصرف',approvedRows.length],['bank','التحويل البنكي',bank.reduce((n,g)=>n+g.items.length,0)],['cash','الصرف النقدي',cash.reduce((n,g)=>n+g.items.length,0)],['unpaid','لم يستلموا رواتبهم',scopedUnpaid.length],['paid','سجل الصرف والمستندات',scopePaid.length]].map(([key,label,count])=><button key={key} type="button" aria-pressed={mode===key} style={{background:'#234639',color:'#fff',border:mode===key?'2px solid #c7b578':'2px solid #234639',borderRadius:10,minHeight:52,fontWeight:700,boxShadow:mode===key?'0 3px 0 #c7b578':'none'}} disabled={saving||Boolean(edit)} onClick={()=>setMode(key)}><span>{label}</span><span className="payroll-tab-count">{count}</span></button>)}
 </nav>

 {notice&&<section role="status" style={{...cardStyle,background:'#edf5ef'}}><h3>إشعار اعتماد المبلغ للصرف · {notice.count} راتبًا</h3><p>أرسل إشعار الاعتماد للمدير التنفيذي ومدير عام المشاريع. بعد تأكيد الإرسال يدويًا تظهر إجراءات توثيق الصرف للرواتب الواردة في الرسالة.</p><textarea readOnly rows={7} value={notice.text} style={{width:'100%'}}/>
 <div style={{display:'flex',flexWrap:'wrap',gap:12,alignItems:'end'}}>{[['executive','المدير التنفيذي'],['projects','مدير عام المشاريع']].map(([key,label])=>{const phone=executiveWhatsAppPhone(recipients[key]);return <div key={key}><label>{label}<input type="tel" dir="ltr" value={recipients[key]} placeholder="9665xxxxxxxx" onChange={e=>{setRecipients(old=>({...old,[key]:e.target.value}));setOpened(old=>({...old,[key]:false}));}}/></label><button type="button" disabled={!phone} onClick={()=>{window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(notice.text),'_blank','noopener,noreferrer');setOpened(old=>({...old,[key]:true}));}}>{opened[key]?'إعادة فتح واتساب — ':'إرسال واتساب — '}{label}</button></div>})}<button type="button" onClick={()=>navigator.clipboard.writeText(notice.text).catch(()=>{})}>نسخ الرسالة</button><button type="button" className="primary" disabled={!noticeValid||!opened.executive||!opened.projects||executiveWhatsAppPhone(recipients.executive)===executiveWhatsAppPhone(recipients.projects)} onClick={confirmNotice}>أؤكد إرسال الرسالة للمستلمين · إتاحة الصرف</button><button type="button" onClick={onDismissNotice}>لاحقًا</button></div></section>}
 {progress&&<p role="status">جارٍ اعتماد الصرف: {progress.done} من {progress.total} · {progress.failed} تعذر</p>}
 {mode==='review'&&<><h3>الكشوفات المستلمة من إدارة المشاريع</h3><p>راجع التوزيع لكل شركة ثم اعتمد الرواتب الجاهزة جماعيًا. الاعتماد لا يسجل دفعًا فعليًا.</p>
 <div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'12px 0'}}><button type="button" className="primary" disabled={saving||Boolean(edit)||!pendingRows.length} onClick={()=>onApproveGroup(pendingRows)}>اعتماد وإرسال إشعار واتساب {company?'للشركة المحددة':'لجميع الشركات'} ({pendingRows.length})</button></div>
 {blockedCount>0&&<p role="alert">{blockedCount} راتبًا يحتاج مراجعة ولن يدخل في الاعتماد. إجماليات الكشوفات تشمل التوزيعات المطابقة، بما فيها المبالغ المعلقة؛ الاعتماد يقتصر على الجاهزة.</p>}
 {review.length>0&&<StatementsDisclosure key="review-statements" title="كشوفات الشركات" count={review.length} total={sum(review)} render={()=>review.map(g=><CompanyDisclosure key={g.company} name={g.name} count={g.items.length} total={g.total} bank={companyChannelTotal(g,reviewBank)} cash={companyChannelTotal(g,reviewCash)} render={()=><>
 <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{printButtons(g,reviewBank,reviewCash,false)}</div>
 <div className="table-wrap"><table style={{minWidth:850}}><thead><tr><th>الموظف / الرقم</th><th>مدير المشروع</th><th>الصافي (ر.س)</th><th>التحويل (ر.س)</th><th>الكاش (ر.س)</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{g.items.map(i=>{const d=i.row.data;return <tr key={i.row.id}><td>{i.name}<small style={{display:'block'}}>{i.number||'—'}</small>{i.row.data.finance_earned_due_authorization&&<small style={{display:'block',color:'#875b19'}}>مستحقات إيقاف · غير نشط</small>}</td><td>{managerFor?.(i.row)||'—'}</td><td>{i.valid?financeMoney(i.net):'غير مطابق'}</td><td>{i.valid?financeMoney(amount(i.row,'bank_amount')):'—'}</td><td>{i.valid?financeMoney(amount(i.row,'cash_amount')):'—'}</td><td>{i.row.payroll_return_hold?'معلق مؤقتًا':!i.valid?'توزيع غير مطابق':i.net===0?'صافي صفر':i.canApprove?'جاهز للاعتماد':'يتطلب مراجعة'}</td><td><div style={{display:'flex',gap:6,flexWrap:'wrap'}}>{i.canApprove&&<button type="button" disabled={saving||Boolean(edit)} onClick={()=>setEdit({id:i.row.id,revision:i.row.revision,bank:String(d.bank_amount),note:''})}>تعديل التوزيع</button>}{i.canApprove&&<button type="button" className="primary" disabled={saving||Boolean(edit)} onClick={()=>onApprove(i.row)}>اعتماد وإشعار</button>}<button type="button" disabled={saving||Boolean(edit)} onClick={()=>onReturn(i.row)}>إعادة للمراجعة</button></div></td></tr>})}</tbody></table></div></>}/>)}/>}
 {!review.length&&<p>لا توجد رواتب بانتظار المراجعة ضمن الشركة والشهر.</p>}
 {edit&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" dir="rtl"><h3>تعديل توزيع مبلغ الصرف</h3>{candidate?<><p>{identity(candidate).name} · صافي الراتب {financeMoney(Math.round(Number(candidate.data.net)*100))} ر.س</p><label>مبلغ التحويل البنكي (ريال)<input type="number" min={0} max={candidate.data.net} step={Number.isInteger(Number(candidate.data.net))?1:0.01} value={edit.bank} disabled={saving} onChange={e=>setEdit(x=>({...x,bank:e.target.value}))}/></label><p>الكاش المتبقي: {preview?financeMoney(Math.round(preview.cash_amount*100)):'مبلغ غير صالح'}</p><label>سبب التعديل<textarea value={edit.note} maxLength={300} onChange={e=>setEdit(x=>({...x,note:e.target.value}))}/></label><button type="button" className="primary" disabled={saving||!preview||!edit.note.trim()} onClick={async()=>{if(await onEdit(candidate,Math.round(Number(edit.bank)*100),edit.note.trim()))setEdit(null)}}>حفظ التوزيع في السلة</button></>:<p>تغيرت نسخة الراتب؛ أعد فتح التعديل.</p>}<button type="button" disabled={saving} onClick={()=>setEdit(null)}>إلغاء</button></section></div>}
 </>}

 {mode==='execution'&&<><h3>الصرف الفردي بعد اعتماد المدير المالي</h3><p>لا يسجل الراتب كمصروف إلا بعد الدفع الفعلي وإدخال مرجع الحوالة أو سند الصرف، لكامل مبلغ الراتب.</p>{needsNotice.length>0&&<div role="status" style={{...cardStyle,background:'#f9f5e7'}}><strong>{needsNotice.length} راتبًا معتمدًا بانتظار تأكيد إرسال الإشعار</strong><p>أرسل الإشعار قبل بدء إجراءات الصرف.</p><button type="button" className="primary" disabled={saving} onClick={()=>onRegenerateNotice(needsNotice)}>إرسال إشعار الاعتماد عبر واتساب ({needsNotice.length})</button></div>}
 {execution.length>0&&<StatementsDisclosure key="execution-statements" title="كشوفات الشركات المعتمدة" count={execution.length} total={sum(execution)} render={()=>execution.map(g=><CompanyDisclosure key={g.company} name={g.name} count={g.items.length} total={g.total} bank={companyChannelTotal(g,bank)} cash={companyChannelTotal(g,cash)} render={()=><><div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{printButtons(g,bank,cash,true)}</div>
 {bank.find(b=>b.company===g.company)?.items.some(i=>!i.iban)&&<p role="alert">توجد حسابات بنكية تحتاج استكمال الآيبان قبل التحويل.</p>}
 <div className="table-wrap"><table style={{minWidth:760}}><thead><tr><th>الموظف / الرقم</th><th>التحويل</th><th>الكاش</th><th>إجمالي الصرف</th><th>الحالة</th><th>الإجراء الفردي</th></tr></thead><tbody>{g.items.map(i=><tr key={i.row.id}><td>{i.name}<small style={{display:'block'}}>{i.number||'—'}</small>{i.row.data.finance_earned_due_authorization&&<small style={{display:'block',color:'#875b19'}}>مستحقات إيقاف · غير نشط</small>}</td><td>{financeMoney(amount(i.row,'bank_amount'))}</td><td>{financeMoney(amount(i.row,'cash_amount'))}</td><td>{financeMoney(i.net)}</td><td>معتمد للصرف</td><td>{notifiedKeys.has(keyFor(i.row))?<button type="button" className="primary" disabled={saving} onClick={()=>onRecord(i.row)}>تم الصرف · قيد المستند</button>:<small>بانتظار تأكيد إرسال الإشعار</small>} <button type="button" disabled={saving} onClick={()=>onReturn(i.row)}>إعادة للمراجعة</button></td></tr>)}</tbody></table></div></>}/>)}/>}
 {!execution.length&&<p>لا توجد رواتب معتمدة بانتظار الصرف الفعلي.</p>}</>}
 {['bank','cash'].includes(mode)&&<>{(mode==='bank'?bank:cash).length>0&&<StatementsDisclosure key={mode+'-statements'} title={mode==='bank'?'كشوف التحويل البنكي':'كشوف الصرف النقدي'} count={(mode==='bank'?bank:cash).length} total={sum(mode==='bank'?bank:cash)} render={()=>(mode==='bank'?bank:cash).map(group=><CompanyDisclosure key={group.company} name={group.name} count={group.items.length} total={group.total} render={()=><>{canPrint&&allNotified(group)&&<button type="button" disabled={saving} onClick={()=>onPrint(group,mode,true)}>طباعة الكشف المعتمد</button>}{!allNotified(group)&&<button type="button" className="primary" disabled={saving} onClick={()=>onRegenerateNotice(group.items.filter(i=>!notifiedKeys.has(keyFor(i.row))).map(i=>i.row))}>إرسال إشعار الاعتماد قبل الصرف</button>}
 {mode==='bank'&&group.items.some(i=>!i.iban)&&<p role="alert">استكمل الآيبان للموظفين قبل تنفيذ التحويل.</p>}
 <div className="table-wrap"><table style={{minWidth:mode==='bank'?850:620}}><thead><tr><th>الموظف / الرقم</th>{mode==='bank'&&<><th>البنك</th><th>الآيبان</th></>}<th>المبلغ (ر.س)</th><th>الحالة</th></tr></thead><tbody>{group.items.map(i=><tr key={i.row.id}><td>{i.name}<small style={{display:'block'}}>{i.number||'—'}</small>{i.row.data.finance_earned_due_authorization&&<small style={{display:'block',color:'#875b19'}}>مستحقات إيقاف · غير نشط</small>}</td>{mode==='bank'&&<><td>{i.bankName||'—'}</td><td dir="ltr">{i.iban||'يحتاج استكمال'}</td></>}<td>{financeMoney(i.amount)}</td><td>{!notifiedKeys.has(keyFor(i.row))?'بانتظار تأكيد الإشعار':i.mixed?'معتمد · صرف مختلط':'معتمد للصرف'}</td></tr>)}</tbody></table></div></>}/>)}/>}{!(mode==='bank'?bank:cash).length&&<p>لا توجد مبالغ معتمدة لهذه الطريقة في النطاق.</p>}</>}
 {mode==='unpaid'&&<UnpaidPayrollRegister rows={scopedUnpaid} identity={identity} managerFor={managerFor}/>}
 {mode==='paid'&&<section><div className="payroll-own-summary"><div><small>إجمالي المصروف</small><strong>{financeMoney(scopePaid.reduce((n,r)=>n+amount(r,'net'),0))} ر.س</strong></div><div><small>عدد الرواتب الموثقة</small><strong>{scopePaid.length}</strong></div></div><h3>سجل الرواتب المصروفة فعليًا</h3><p>هذه الرواتب موثقة كصرف فعلي وليست جزءًا من كشوف التنفيذ الجديدة.</p>{scopePaid.length?<div className="table-wrap"><table style={{minWidth:900}}><thead><tr><th>الموظف</th><th>الشركة</th><th>صافي الراتب</th><th>تحويل</th><th>كاش</th><th>تاريخ الصرف / المرجع</th><th>المستند</th></tr></thead><tbody>{scopePaid.map(row=><tr key={row.id}><td>{identity(row).name}</td><td>{companyDisplayName(row.company)}</td><td>{financeMoney(Math.round(Number(row.data.net)*100))}</td><td>{financeMoney(Math.round(Number(row.data.bank_amount)*100))}</td><td>{financeMoney(Math.round(Number(row.data.cash_amount)*100))}</td><td>{String(row.data.paid_at).slice(0,10)} · {row.data.payment_reference||'—'}</td><td>{canPrint&&<button type="button" disabled={saving} onClick={()=>onReceipt(row)}>سند الاستلام</button>}</td></tr>)}</tbody></table></div>:<p>لا يوجد صرف موثق ضمن هذا النطاق.</p>}</section>}
 </div>;
}

// Same read-only unpaid register for Projects and the authorized Finance scope.
export function UnpaidPayrollRegister({rows,identity,managerFor}){
 const [query,setQuery]=useState(''),[stage,setStage]=useState('');
 const status=r=>r.data.individual_finance_approved_at&&Number(r.data.individual_finance_approved_revision)===Number(r.revision)?'معتمد للصرف · لم يصرف':r.data.individual_finance_sent_at?'محال للمالية · لم يصرف':r.data.projects_basket_approved_at?'معتمد إداريًا · في السلة':'قيد المراجعة والإرسال';
 const q=query.trim().toLocaleLowerCase('ar');
 const items=unpaidPayrollRows(rows).filter(r=>(!stage||status(r)===stage)&&(!q||[identity(r).name,identity(r).number,companyDisplayName(r.company),managerFor?.(r)].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q))));
 const groups=new Map();for(const r of items){const k=canonicalCompany(r.company)||r.company;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 const total=(rs,k)=>rs.reduce((n,r)=>n+(Number.isFinite(amount(r,k))?amount(r,k):0),0);
 return <section dir="rtl"><CompactStatementStyles/><h3>الموظفون الذين لم يستلموا رواتبهم</h3><div className="payroll-own-summary"><div><small>عدد الموظفين</small><strong>{new Set(items.map(r=>r.data.employee_id||r.id)).size}</strong></div><div><small>صافي المستحقات غير المصروفة</small><strong>{financeMoney(total(items,'net'))} ر.س</strong></div><div><small>الكاش</small><strong>{financeMoney(total(items,'cash_amount'))} ر.س</strong></div><div><small>التحويل البنكي</small><strong>{financeMoney(total(items,'bank_amount'))} ر.س</strong></div></div>
 <div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'12px 0'}}><label>بحث<input type="search" placeholder="اسم الموظف أو الشركة أو المدير" value={query} onChange={e=>setQuery(e.target.value)}/></label><label>مرحلة الراتب<select value={stage} onChange={e=>setStage(e.target.value)}><option value="">جميع المراحل</option>{[...new Set(rows.map(status))].map(s=><option key={s}>{s}</option>)}</select></label></div>
 {groups.size>0&&<StatementsDisclosure title="كشوف الشركات غير المصروفة" count={groups.size} total={total(items,'net')} render={()=>[...groups].map(([company,rs])=><CompanyDisclosure key={company} name={companyDisplayName(company)} count={rs.length} total={total(rs,'net')} bank={total(rs,'bank_amount')} cash={total(rs,'cash_amount')} render={()=><><div className="table-wrap"><table style={{minWidth:720}}><thead><tr><th>الموظف / الرقم</th><th>المدير المباشر</th><th>الكاش</th><th>التحويل</th><th>الصافي</th><th>الحالة</th></tr></thead><tbody>{rs.map(r=><tr key={r.id}><td><strong>{identity(r).name}</strong><small style={{display:'block'}}>{identity(r).number||'—'}</small></td><td>{managerFor?.(r)||'—'}</td><td>{financeMoney(amount(r,'cash_amount'))}</td><td>{financeMoney(amount(r,'bank_amount'))}</td><td>{financeMoney(amount(r,'net'))}</td><td>{status(r)}</td></tr>)}</tbody></table></div></>}/>)}/>}{!items.length&&<p>لا توجد رواتب مستحقة غير مصروفة في النطاق المحدد.</p>}</section>;
}
