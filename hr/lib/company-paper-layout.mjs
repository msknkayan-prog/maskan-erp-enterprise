// Per-company print configuration. Empty fields retain the template's own defaults.
export const companyPaperMarginFields=[
 ['print_margin_top','أعلى'],['print_margin_right','يمين'],
 ['print_margin_bottom','أسفل'],['print_margin_left','يسار']
];
export const companyPaperFieldKeys=[...companyPaperMarginFields.map(([key])=>key),'print_footer'];
const edges=['top','right','bottom','left'];
export function normalizeCompanyPaperField(key,value){
 const s=String(value??'').trim();
 if(key==='print_footer'){
  if(s.length>1000)throw Error('تذييل الورقة لا يتجاوز 1000 حرف');
  return s;
 }
 if(!companyPaperMarginFields.some(([k])=>k===key))return s;
 if(!s)return '';
 if(!/^\d+(?:\.\d+)?$/.test(s)||!Number.isFinite(Number(s))||Number(s)<8||Number(s)>25)
  throw Error('هوامش الورقة يجب أن تكون بين 8 و25 مم');
 return String(Number(s));
}
export function companyPaperLayout(data={}){
 const margins={};
 for(const edge of edges){
  try{const v=normalizeCompanyPaperField('print_margin_'+edge,data['print_margin_'+edge]);if(v) margins[edge]=Number(v);}catch{}
 }
 const footer=String(data.print_footer??'').trim().slice(0,1000);
 return Object.keys(margins).length||footer?{margins,footer}:null;
}
export function resolvePaperMargins(layout,fallback=10){
 return Object.fromEntries(edges.map(edge=>{
  const n=layout?.margins?.[edge];
  return [edge,typeof n==='number'&&Number.isFinite(n)&&n>=8&&n<=25?n:fallback];
 }));
}
export function paperMarginCss(margins){return edges.map(edge=>margins[edge]+'mm').join(' ');}
export const companyFooterStyle='border-top:1px solid #b89756;margin:10px 0 0;padding:6px 0;text-align:center;direction:rtl;font:11px/1.5 Tahoma,Arial,sans-serif;color:#564730;white-space:pre-wrap;overflow-wrap:anywhere;break-inside:avoid;page-break-inside:avoid;';
export function appendCompanyPaperFooter(doc,container,layout){
 if(!container||!layout?.footer||container.querySelector('[data-company-paper-footer]'))return;
 const footer=doc.createElement('div');
 footer.setAttribute('data-company-paper-footer','');
 footer.style.cssText=companyFooterStyle;
 footer.textContent=layout.footer;
 const fixedFooter=Array.from(container.children||[]).find(child=>child.classList?.contains('letterfooter'));
 if(fixedFooter)container.insertBefore(footer,fixedFooter);else container.append(footer);
}
