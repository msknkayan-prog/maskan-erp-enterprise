// Central overrides preserve the protected imported source and issued quote snapshots.
export const sourceCodeFor=id=>'SRC-'+String(id).padStart(3,'0');
export const catalogOverrideFields='code,revision,edited,deleted,name,unit,basis,material,labor';
export function validateCatalogEdit(input){
 if(!input||typeof input.code!=='string'||!input.code.trim()||input.code.length>160||!Number.isInteger(input.revision)||input.revision<0||!['edit','delete'].includes(input.action))return null;
 if(input.action==='delete')return {deleted:true};
 const {name,unit,basis,material,labor}=input;
 if(typeof name!=='string'||!name.trim()||name.trim().length>500||typeof unit!=='string'||!unit.trim()||unit.trim().length>100||typeof basis!=='string'||basis.length>2000)return null;
 const rate=v=>v===''||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e8;
 if(!rate(material)||!rate(labor)||input.code.startsWith('SRC-')&&material==='')return null;
 return {edited:true,deleted:false,name:name.trim(),unit:unit.trim(),basis:basis.trim(),material:material===''?null:material,labor:labor===''?null:labor};
}
export function applySourceOverrides(basket,overrides=[]){
 const map=new Map(overrides.map(x=>[x.code,x]));
 return basket.map(b=>{const o=map.get(sourceCodeFor(b.id));if(!o)return b;
  return {...b,catalogOverride:o,...(o.edited?{name:o.name,price:Number(o.material),tax_basis:'قبل الضريبة',unit_hint:o.unit,unit_check:b.unit_check||o.unit!==(Number(b.auto_units)>1?'ماسورة '+b.auto_units+' م':b.unit_check?'وحدة شراء (تحقق)':'عدد')}:{} )};
 });
}
export function applyCatalogOverrides(rows,overrides=[]){
 const map=new Map(overrides.map(x=>[x.code,x]));
 return rows.flatMap(row=>{
  const o=map.get(row.code);if(o?.deleted)return [];
  if(!o?.edited)return [{...row,catalogRevision:o?.revision||0}];
  // Source links in newly selected items use the effective source price; base catalogue manual edits are independent.
  if(row.code.startsWith('SRC-'))return [{...row,catalogRevision:o.revision,catalogSpec:o.basis,name:o.name,unit:o.unit,labor:o.labor??''}];
  const {basketId,basketUnits,basketTaxBasis,...unlinked}=row;
  return [{...unlinked,catalogRevision:o.revision,catalogSpec:o.basis,basketManual:true,name:o.name,unit:o.unit,basis:o.basis,material:o.material??'',labor:o.labor??''}];
 });
}
export async function fetchCatalogOverrides(headers){
 const url=new URL(process.env.SUPABASE_URL+'/rest/v1/maskan_mep_catalog_overrides');url.searchParams.set('select',catalogOverrideFields);url.searchParams.set('limit','1000');
 const r=await fetch(url,{headers,cache:'no-store'});if(!r.ok)throw Error('تعذر تحميل تعديلات دليل الأسعار');const data=await r.json();if(!Array.isArray(data))throw Error('تعديلات الدليل غير صالحة');return data;
}
