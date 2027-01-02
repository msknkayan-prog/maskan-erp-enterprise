import {cookies} from 'next/headers';
import {workspaceOK} from '../../../lib/mep-estimator.mjs';
import {fetchPriceBasket,validBasketLinks} from '../../../lib/mep-price-basket.mjs';
import {fetchCatalogOverrides,validateCatalogEdit,catalogOverrideFields,sourceCodeFor,manualCatalogCode} from '../../../lib/mep-catalog-admin.mjs';
export const dynamic='force-dynamic';
const reply=(doc,status=200)=>Response.json(doc,{status,headers:{'Cache-Control':'private, no-store'}});
const companyKey=(req)=>{const company=new URL(req.url).searchParams.get('company')||'الكل';return company.length<=160?company:null};
async function getAccess(){return (await cookies()).get('hr_access')?.value}
function rest(token,company,revision){const url=new URL(process.env.SUPABASE_URL+'/rest/v1/maskan_mep_drafts');url.searchParams.set('company','eq.'+company);if(revision!==undefined)url.searchParams.set('revision','eq.'+revision);url.searchParams.set('select','payload,revision');const headers={'Authorization':'Bearer '+token,'apikey':process.env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json','Prefer':'return=representation'};return {url,headers};}
export async function GET(req){try{const token=await getAccess(),company=companyKey(req);if(!token)return reply({error:'يرجى تسجيل الدخول'},401);if(!company)return reply({error:'شركة غير صالحة'},400);const {url,headers}=rest(token,company);const catalogUrl=process.env.SUPABASE_URL+'/rest/v1/maskan_mep_catalog?select=payload&id=eq.1';const overrides=await fetchCatalogOverrides(headers);const [r,c,basket]=await Promise.all([fetch(url,{headers,cache:'no-store'}),fetch(catalogUrl,{headers,cache:'no-store'}),fetchPriceBasket(headers,overrides)]);if(!r.ok||!c.ok)return reply({error:'تعذر تحميل الدراسات ودليل الأسعار من قاعدة البيانات'},r.status===401||c.status===401?401:503);const [rows,catalog]=await Promise.all([r.json(),c.json()]);if(!Array.isArray(catalog)||!Array.isArray(catalog[0]?.payload))return reply({error:'الحساب غير مخوّل بدليل التسعير أو الدليل غير متاح'},403);if(!Array.isArray(rows)||rows.length>1)return reply({error:'سجل غير صالح'},409);return reply({...rows[0]||{payload:null,revision:0},catalog:catalog[0].payload,basket,overrides});}catch{return reply({error:'تعذر الاتصال بخدمة التسعير'},503)}}
export async function POST(req){try{if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'مصدر الطلب غير صالح'},403);const token=await getAccess(),company=companyKey(req);if(!token)return reply({error:'يرجى تسجيل الدخول'},401);if(!company)return reply({error:'شركة غير صالحة'},400);const raw=await req.text();if(new TextEncoder().encode(raw).length>2000000)return reply({error:'حجم المسودات أكبر من الحد المسموح؛ صدّر نسخة Excel'},413);const input=JSON.parse(raw);if(!workspaceOK(input?.payload)||!Number.isInteger(input.revision)||input.revision<0)return reply({error:'بيانات التسعير غير صالحة'},400);const {url,headers}=rest(token,company,input.revision);if(!validBasketLinks(input.payload,await fetchPriceBasket(headers)))return reply({error:'تغيرت أسعار السلة أو وحداتها؛ حدّث الصفحة وراجع الأسعار قبل الحفظ'},409);let r;if(input.revision===0){url.searchParams.delete('company');url.searchParams.delete('revision');r=await fetch(url,{method:'POST',headers,body:JSON.stringify({company,payload:input.payload,revision:1}),cache:'no-store'});}else{r=await fetch(url,{method:'PATCH',headers,body:JSON.stringify({payload:input.payload,revision:input.revision+1,updated_at:new Date().toISOString()}),cache:'no-store'});}if(r.status===409)return reply({error:'تغيرت المسودات على جهاز آخر؛ صدّر نسخة ثم حدّث الصفحة قبل الحفظ'},409);if(!r.ok){const reason=await r.json().catch(()=>({}));if(reason.code==='23514'&&/Fixed template lines|Create a separate scenario/.test(reason.message||''))return reply({error:'بنود الحصر الافتراضي مثبتة. لإنشاء حصر مختلف اختر سيناريو مستقلًا دون تعديل البنود الأصلية.'},400);return reply({error:r.status===403?'الحساب غير مخوّل بإضافة أو تعديل أو حذف هذه الدراسة، أو المشروع خارج نطاقه.':'تعذر حفظ الدراسات في قاعدة البيانات'},r.status===401?401:r.status===403?403:503);}const rows=await r.json();if(!Array.isArray(rows)||rows.length!==1)return reply({error:'تغيرت المسودات على جهاز آخر؛ صدّر نسخة ثم حدّث الصفحة'},409);return reply({revision:rows[0].revision,payload:rows[0].payload});}catch{return reply({error:'تعذر حفظ المسودات؛ تحقق من الاتصال وحاول ثانية'},503)}}

// Master-item operations are separate from the individual's saved study. Database RLS enforces admin-only writes.
export async function PATCH(req){try{
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'مصدر الطلب غير صالح'},403);
 const token=await getAccess(),company=companyKey(req);if(!token)return reply({error:'يرجى تسجيل الدخول'},401);if(!company)return reply({error:'شركة غير صالحة'},400);
 const raw=await req.text();if(raw.length>16000)return reply({error:'بيانات الصنف أكبر من المسموح'},413);
 let input;try{input=JSON.parse(raw)}catch{return reply({error:'بيانات الصنف غير صالحة'},400);}
 const patch=validateCatalogEdit(input);if(!patch)return reply({error:'تحقق من اسم الصنف والوحدة والأسعار غير السالبة'},400);
 const {headers}=rest(token,company);
 const catalogUrl=process.env.SUPABASE_URL+'/rest/v1/maskan_mep_catalog?select=payload&id=eq.1';
 const overrides=await fetchCatalogOverrides(headers);
 const [catalogResponse,basket]=await Promise.all([fetch(catalogUrl,{headers,cache:'no-store'}),fetchPriceBasket(headers,overrides)]);
 if(!catalogResponse.ok)return reply({error:'تعذر قراءة دليل الأسعار'},403);
 const data=await catalogResponse.json(),catalog=data[0]?.payload;
 if(!Array.isArray(catalog))return reply({error:'دليل الأسعار غير متاح'},503);
 const sourceExists=catalog.some(r=>r.code===input.code)||basket.some(b=>sourceCodeFor(b.id)===input.code);
 const prior=overrides.find(o=>o.code===input.code);
 const customExists=manualCatalogCode(input.code)&&prior?.edited&&prior?.catalog_trade&&prior?.catalog_stage&&!prior.deleted;
 if(input.action==='create'){
  if(sourceExists||prior)return reply({error:'تم استخدام كود الصنف بالفعل؛ حدّث الدليل قبل إعادة المحاولة'},409);
 }else{
  if(!sourceExists&&!customExists)return reply({error:'الصنف غير موجود في الدليل'},404);
  if(prior?.deleted||(prior?.revision||0)!==input.revision)return reply({error:'تغير الصنف على جهاز آخر؛ حدّث الصفحة قبل التعديل'},409);
 }
 const url=new URL(process.env.SUPABASE_URL+'/rest/v1/maskan_mep_catalog_overrides');
 url.searchParams.set('select',catalogOverrideFields);
 if(prior){url.searchParams.set('code','eq.'+input.code);url.searchParams.set('revision','eq.'+input.revision);}
 const result=await fetch(url,{headers,method:prior?'PATCH':'POST',body:JSON.stringify({...patch,...(!prior?{code:input.code}:{}),revision:input.revision+1}),cache:'no-store'});
 if(!result.ok)return reply({error:result.status===409?'تغير الصنف على جهاز آخر؛ حدّث الصفحة':result.status===401||result.status===403?'تعديل دليل الأسعار متاح للمدير العام فقط':'تعذر حفظ تعديل الصنف'},result.status===409?409:result.status===401||result.status===403?403:503);
 const rows=await result.json();if(!Array.isArray(rows)||rows.length!==1)return reply({error:'لا تملك صلاحية التعديل أو تغير الصنف؛ حدّث الصفحة'},409);
 const next=await fetchCatalogOverrides(headers);
 return reply({catalog,basket:await fetchPriceBasket(headers,next),overrides:next,...(input.action==='create'?{createdCode:input.code}:{})});
 }catch{return reply({error:'تعذر إتمام تعديل دليل الأسعار؛ تحقق من الاتصال وحدّث الصفحة قبل إعادة المحاولة'},503);}}
