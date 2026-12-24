import {validPayrollNoticeMonth} from './finance-notice-link.mjs';
import {financeNoticeAccent} from './finance-review.mjs';
// Server only. No credentials or phone numbers in the client bundle.
const baseRoles=['executive','projects_director'];
const recipientLabels={executive:'المدير التنفيذي',projects_director:'مدير عام المشاريع',additional_recipient:'المستلم الإضافي'};
export const financeRecipientDefaultName=role=>recipientLabels[role]||'';
const phone=value=>String(value||'').trim().replace(/^00/,'').replace(/^\+/,'');
const validPhone=value=>/^9665\d{8}$/.test(value);
export function financeWhatsAppContacts(get=k=>globalThis.Deno?.env?.get(k),additionalPhone='',fallbacks={}){
 const v=k=>phone(get('MASKAN_FINANCE_WA_'+k)||fallbacks[k]);
 const contacts=[{role:'executive',phone:v('EXECUTIVE_PHONE')},{role:'projects_director',phone:v('PROJECTS_PHONE')}];
 if(additionalPhone)contacts.push({role:'additional_recipient',phone:phone(additionalPhone)});
 return contacts.map(r=>({...r,phone:validPhone(r.phone)?r.phone:''}));
}
export function financeWhatsAppConfig(get=k=>globalThis.Deno?.env?.get(k),additionalPhone='',fallbacks={},overrideContacts=null){
 const v=k=>String(get('MASKAN_FINANCE_WA_'+k)||'').trim();
 if(v('ENABLED')!=='true')return {ready:false,status:'disabled'};
 const token=v('TOKEN'),phoneId=v('PHONE_NUMBER_ID'),version=v('GRAPH_VERSION'),template=v('TEMPLATE'),language=v('LANGUAGE');
 const linkTemplate=v('LINK_TEMPLATE'),documentTemplate=v('DOCUMENT_TEMPLATE');
 const recipients=overrideContacts||financeWhatsAppContacts(get,additionalPhone,fallbacks);
 if([linkTemplate,documentTemplate].some(t=>t&&!/^[a-z0-9_]{1,128}$/.test(t)))return {ready:false,status:'incomplete'};
 if(!token||!/^\d{5,30}$/.test(phoneId)||!/^v[1-9]\d*\.0$/.test(version)||!/^[a-z0-9_]{1,128}$/.test(template)||!/^[a-z]{2}(?:_[A-Z]{2})?$/.test(language)||recipients.some(r=>!validPhone(r.phone))||new Set(recipients.map(r=>r.phone)).size!==recipients.length||v('RECIPIENT_CONSENT')!=='true')return {ready:false,status:'incomplete'};
 return {ready:true,token,phoneId,version,template:documentTemplate||linkTemplate||template,linkEnabled:Boolean(documentTemplate||linkTemplate),documentEnabled:Boolean(documentTemplate),language,recipients};
}
export function financeWhatsAppSummary(rows){
 const groups=new Map(),amount=v=>Math.round(Number(v)*100),fmt=v=>(v/100).toLocaleString('en-US',{maximumFractionDigits:2});
 for(const row of rows){const name=String(row.company||'').replace(/[\r\n\t]+/g,' ').trim(),d=row.data,g=groups.get(name)||{bank:0,cash:0,net:0};g.bank+=amount(d.bank_amount);g.cash+=amount(d.cash_amount);g.net+=amount(d.net);groups.set(name,g);}
 const totals={bank:0,cash:0,net:0};const line=(name,g)=>name+' — تحويل '+fmt(g.bank)+'، كاش '+fmt(g.cash)+'، إجمالي '+fmt(g.net)+' ر.س';
 const parts=[...groups.entries()].sort(([a],[b])=>a.localeCompare(b,'ar')).map(([name,g])=>{for(const k of Object.keys(totals))totals[k]+=g[k];return financeNoticeAccent(name).emoji+' '+line(name,g);});
 const text=[line('الإجمالي',totals),...parts].join('؛ ');
 if(text.length>1000)throw Error('ملخص الشركات طويل لقالب واتساب؛ قسّم الاعتماد');
 return text;
}
export async function financeWhatsAppSubmit(config,month,summary,fetcher=fetch,pdf=null){
 if(!config.ready)throw Error('WhatsApp configuration disabled');
 if(!validPayrollNoticeMonth(month))throw Error('Invalid payroll notice month');
 const components=[{type:'body',parameters:[{type:'text',text:month},{type:'text',text:summary}]}];
 if(config.linkEnabled)components.push({type:'button',sub_type:'url',index:'0',parameters:[{type:'text',text:month}]});
 if(config.documentEnabled){
  const blocked=status=>config.recipients.map(r=>({role:r.role,status,stage:'media_upload'}));
  if(!(pdf instanceof Uint8Array)||pdf.length<10||pdf.length>2000000||new TextDecoder().decode(pdf.slice(0,5))!=='%PDF-')return blocked('rejected');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  try{
   const form=new FormData();form.append('messaging_product','whatsapp');form.append('type','application/pdf');form.append('file',new Blob([pdf],{type:'application/pdf'}),'Maskan-HR-'+month+'.pdf');
   const res=await fetcher('https://graph.facebook.com/'+config.version+'/'+config.phoneId+'/media',{method:'POST',headers:{Authorization:'Bearer '+config.token},signal:controller.signal,body:form,redirect:'error'});
   const json=await res.json().catch(()=>null),id=json?.id;
   if(!res.ok||typeof id!=='string'||!/^\d{5,50}$/.test(id))return blocked(res.status>=400&&res.status<500?'rejected':'uncertain');
   components.unshift({type:'header',parameters:[{type:'document',document:{id,filename:'Maskan-HR-'+month+'.pdf'}}]});
  }catch{return blocked('uncertain');}finally{clearTimeout(timer);}
 }
 return Promise.all(config.recipients.map(async recipient=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
   const res=await fetcher('https://graph.facebook.com/'+config.version+'/'+config.phoneId+'/messages',{method:'POST',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},signal:controller.signal,redirect:'error',body:JSON.stringify({messaging_product:'whatsapp',recipient_type:'individual',to:recipient.phone,type:'template',template:{name:config.template,language:{code:config.language},components}})});
   const json=await res.json().catch(()=>null),id=json?.messages?.[0]?.id;
   return {role:recipient.role,status:res.ok&&typeof id==='string'&&id.length>0&&id.length<=512?'accepted':res.status>=400&&res.status<500?'rejected':'uncertain',...(res.ok&&typeof id==='string'&&id.length<=512?{message_id:id}:{})};
  }catch{return {role:recipient.role,status:'uncertain'};}finally{clearTimeout(timer);}
 }));
}
export function financeWhatsAppAccepted(results,roles=baseRoles){return Array.isArray(results)&&results.length===roles.length&&new Set(roles).size===roles.length&&roles.every(role=>results.some(r=>r.role===role&&r.status==='accepted'&&typeof r.message_id==='string'&&r.message_id.length>0));}

// Fixed recipient roles protect the required approval recipients. Names and
// Saudi mobile numbers may be updated only as a complete, validated list.
export function financeRecipientSettings(input,roles){
 if(!Array.isArray(input)||!Array.isArray(roles)||input.length!==roles.length||new Set(roles).size!==roles.length||!roles.every(r=>Object.hasOwn(recipientLabels,r))||new Set(input.map(x=>x?.role)).size!==roles.length)throw Error('يجب حفظ بيانات جميع المستلمين المعتمدين');
 const normalize=value=>{let digits=String(value||'').trim().replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[\s()\-]/g,'').replace(/^\+/,'').replace(/^00/,'');if(/^05\d{8}$/.test(digits))digits='966'+digits.slice(1);if(/^5\d{8}$/.test(digits))digits='966'+digits;return digits;};
 const contacts=roles.map(role=>{
  const r=input.find(c=>c?.role===role);if(!r||typeof r.name!=='string'||typeof r.phone!=='string')throw Error('أدخل الاسم ورقم الجوال لكل مستلم');
  const name=r.name.trim(),phone=normalize(r.phone);
  if(!name||name.length>100||/[\u0000-\u001f\u007f]/.test(name))throw Error('أدخل اسمًا صالحًا لكل مستلم');
  if(!validPhone(phone))throw Error('رقم الجوال السعودي غير صالح: '+financeRecipientDefaultName(role));
  return {role,name,phone};
 });
 if(new Set(contacts.map(c=>c.phone)).size!==contacts.length)throw Error('لا يمكن تكرار رقم الجوال بين المستلمين');
 return contacts;
}
export async function financeRecipientVersion(contacts){
 const content=JSON.stringify(contacts.map(r=>[r.role,r.name,r.phone]));const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(content));
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}
