export const ADDENDUM_MAX=2000;
export function appendAddendumTemplate(value=''){
 const text=String(value??'');
 const template='رقم الملحق: \nتاريخ الملحق: \nقيمة الملحق (ر.س) قبل الضريبة: \nنطاق الأعمال / الشروط: \nملاحظات: ';
 const next=text+(text?'\n\n':'')+template;
 return next.length<=ADDENDUM_MAX?next:text;
}
