// @ts-nocheck
'use client';
import {riahMepTerms,riahMepTotals,riahMepQuoteError} from '../lib/riah-mep-quote.mjs';
import {money} from '../lib/mep-estimator.mjs';
export default function RiahMepForm({value:q,onChange,disabled}){
 const t=riahMepTotals(q),update=(k,v)=>onChange({...q,[k]:v}),warning=riahMepQuoteError(q);
 const numberField=(k,label,max,step)=> <label>{label}<input type="number" min={k==='count'?1:0} max={max} step={step} value={q[k]} disabled={disabled} onChange={e=>{const n=e.target.value===''?'':e.target.valueAsNumber; if(n===''||Number.isFinite(n)&&n>=(k==='count'?1:0)&&n<=max&&(k!=='count'||Number.isInteger(n)))update(k,n===''?'':Math.round(n*100)/100);}}/></label>;
 return <div className="mep-hvac-form" aria-label="عرض سعر سباكة وكهرباء شامل المواد">
 <div className="mep-fields"><label>عناية / الجهة المختصة<input maxLength={100} value={q.attention} disabled={disabled} onChange={e=>update('attention',e.target.value)}/></label><label>نوع الوحدة<select value={q.unit} disabled={disabled} onChange={e=>update('unit',e.target.value)}>{['شقة','فيلا','فيلا سكنية (دور)','وحدة'].map(x=><option key={x}>{x}</option>)}</select></label>{numberField('count','عدد الوحدات',100000,1)}<label>أعمال السباكة شامل المواد / الوحدة (ريال)<input readOnly value={q.plumbingPrice===''?'':money(q.plumbingPrice)} placeholder="بعد مراجعة البنود"/></label><label>أعمال الكهرباء شامل المواد / الوحدة (ريال)<input readOnly value={q.electricPrice===''?'':money(q.electricPrice)} placeholder="بعد مراجعة البنود"/></label></div>
 <p>أدخل الحصر التفصيلي لوحدة واحدة في جدول البنود أدناه، وراجع بنود السباكة والكهرباء. تُحتسب الأسعار والإجماليات تلقائيًا من الحصر المعتمد، ثم تضرب في عدد الوحدات.</p><div className="mep-kpis mep-hvac-totals">{[['إجمالي العرض للوحدة الواحدة',t.unitTotal],['التكلفة الإجمالية قبل الضريبة',t.pre]].map(([label,v])=><div className="mep-kpi mep-highlight" key={label}><span>{label}</span><strong>{warning?'—':money(v)}</strong><small>ريال سعودي</small></div>)}</div>
 <details className="mep-hvac-group" open><summary>نطاق الأعمال وشروط العرض الثابتة</summary><p>توريد وتركيب أعمال سباكة وكهرباء شامل المواد وفق المواصفات الفنية والمخططات المرسلة.</p><ol>{riahMepTerms.map(x=><li key={x}>{x}</li>)}</ol></details>
 {warning&&<p className="mep-hvac-warning" role="status">{warning}</p>}
 </div>;
}

