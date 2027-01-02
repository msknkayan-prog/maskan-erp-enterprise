'use client';
import {pricingUnitOptions} from '../lib/mep-price-basket.mjs';
// Native select works on touch devices without opening the text keyboard.
export default function PricingUnitPicker({value='',options=[],disabled=false,label='الوحدة',onChange}){
 const choices=pricingUnitOptions([...options,value]);
 if(value&&!choices.includes(value))choices.unshift(value);
 return <select className="mep-row-unit-select" title={value||label} aria-label={label} value={value||''} disabled={disabled} onChange={e=>{
  const chosen=e.target.value;
  if(chosen==='__custom_unit__'){const custom=window.prompt('أدخل اسم الوحدة الجديدة',value||'');if(custom?.trim()&&custom.trim().length<=100)onChange(custom.trim());}
  else if(chosen)onChange(chosen);
 }}>
  <option value="" disabled>اختر الوحدة</option>{choices.map(unit=><option key={unit} value={unit}>{unit}</option>)}<option value="__custom_unit__">وحدة أخرى…</option>
 </select>;
}
