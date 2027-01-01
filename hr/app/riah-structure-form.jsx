// @ts-nocheck
'use client';
import {riahMeasurements,riahRules,riahTotals,riahQuoteError} from '../lib/riah-structure-quote.mjs';
import {money} from '../lib/mep-estimator.mjs';
const numeric=e=>e.target.value===''?'':Math.min(1e8,Math.max(0,Number(e.target.value)));
export default function RiahStructureForm({value:q,onChange,disabled}){
 const t=riahTotals(q),warning=riahQuoteError(q),update=(k,v)=>onChange({...q,[k]:v});
 return <div className="mep-hvac-form" aria-label="عرض مصنعية العظم بدون مواد">
 <div className="mep-fields"><label>سعر المصنعية للمتر (ريال قبل الضريبة)<input type="number" min="0" step=".01" value={q.rate} onChange={e=>update('rate',numeric(e))} disabled={disabled}/></label><label>ضريبة القيمة المضافة (%)<input type="number" min="0" max="100" step=".01" value={q.vat} onChange={e=>update('vat',e.target.value===''?'':Math.min(100,numeric(e)))} disabled={disabled}/></label><div className="mep-quote-help"><b>مصنعية فقط — دون توريد المواد</b><small>القالب بدون سعر افتراضي. أدخل سعر المصنعية والكميات الفعلية قبل المراجعة والاعتماد.</small></div></div>
 <div className="mep-kpis mep-hvac-totals">{[['سعر المتر قبل الضريبة',t.rate],['سعر المتر شامل الضريبة',t.rateWithVat],...(t.hasQuantity?[['إجمالي الحصر قبل الضريبة',t.pre],['الضريبة',t.vat],['إجمالي الحصر شامل الضريبة',t.post]]:[])].map(([label,v])=><div className={'mep-kpi '+(label.includes('شامل')?'mep-highlight':'')} key={label}><span>{label}</span><strong>{money(v)}</strong><small>ريال سعودي</small></div>)}</div>
 <details className="mep-hvac-group" open><summary>حصر الكميات</summary><p>أدخل الكميات من المخططات دون تكرار المسطحات. اترك البنود غير المنطبقة فارغة. يلزم حصر كمية واحدة على الأقل لاعتماد الإجمالي.</p><div className="mep-table-scroll mep-hvac-table"><table><thead><tr>{['البند','الوحدة','الكمية الفعلية','طريقة التمتير','كمية التسعير','المبلغ قبل الضريبة'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{riahMeasurements.map((r,i)=><tr key={r.key}><td>{r.label}</td><td>{r.unit}</td><td><input aria-label={'كمية '+r.label} type="number" min="0" step=".01" value={q.quantities[r.key]} placeholder="—" disabled={disabled} onChange={e=>update('quantities',{...q.quantities,[r.key]:numeric(e)})}/></td><td>{r.key==='invertedBeams'?'÷ 3':r.factor===1.5?'× 1.5':'× 1'}</td><td dir="ltr">{money(t.rows[i].billable)}</td><td dir="ltr">{money(t.rows[i].total)}</td></tr>)}
 <tr><td>خرسانة المصعد</td><td>م²</td><td><label>المحيط (م)<input type="number" min="0" step=".01" value={q.elevatorPerimeter} disabled={disabled} onChange={e=>update('elevatorPerimeter',numeric(e))}/></label><label>الارتفاع (م)<input type="number" min="0" step=".01" value={q.elevatorHeight} disabled={disabled} onChange={e=>update('elevatorHeight',numeric(e))}/></label></td><td>المحيط × الارتفاع</td><td dir="ltr">{money(t.rows.at(-1).billable)}</td><td dir="ltr">{money(t.rows.at(-1).total)}</td></tr></tbody></table></div></details>
 <details className="mep-hvac-group" open><summary>طريقة التمتير ونطاق الأعمال</summary><ul>{riahRules.map(r=><li key={r}>{r}</li>)}</ul><label>ملاحظات خاصة بالعرض (اختياري)<textarea maxLength={800} rows={3} value={q.notes} disabled={disabled} onChange={e=>update('notes',e.target.value)}/></label></details>
 {warning&&<p className="mep-hvac-warning" role="status">{warning}</p>}
 </div>
}

