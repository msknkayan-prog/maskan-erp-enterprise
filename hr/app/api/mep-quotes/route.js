import {RIAH_MEP_KIND,RIAH_MEP_TITLE} from '../../../lib/riah-mep-quote.mjs';
import {RIAH_QUOTE_KIND,RIAH_QUOTE_TITLE,isRiahCompany} from '../../../lib/riah-structure-quote.mjs';
import {cookies} from 'next/headers';
import {validQuoteSnapshot,quoteSnapshot,quoteIssueError} from '../../../lib/mep-estimator.mjs';
import {fetchPriceBasket,validBasketLinks} from '../../../lib/mep-price-basket.mjs';
export const dynamic='force-dynamic';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const metadata='quote_number,issued_on,company,study_name,scenario_name,client_name,scenario_id,draft_quote_number:snapshot->scenario->>draftQuoteNumber,draft_quote_year:snapshot->scenario->>draftQuoteYear';
const complete=metadata+',snapshot';
const canonical=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);

const companyKey=req=>{const c=new URL(req.url).searchParams.get('company')||'';return c&&c!=='الكل'&&c.length<=160?c:null};
async function access(){return (await cookies()).get('hr_access')?.value}
function query(token,company,select){const url=new URL(process.env.SUPABASE_URL+'/rest/v1/maskan_mep_quotes');url.searchParams.set('company','eq.'+company);url.searchParams.set('select',select);return {url,headers:{Authorization:'Bearer '+token,apikey:process.env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json',Prefer:'return=representation'}};}
async function listResponse(r){if(!r.ok)throw Error(r.status===401?'انتهت جلسة الدخول':'تعذر الوصول إلى سجل عروض الأسعار');const data=await r.json();if(!Array.isArray(data))throw Error('استجابة سجل عروض الأسعار غير صالحة');return data;}
export async function GET(req){try{
 const token=await access(),company=companyKey(req);if(!token)return reply({error:'يرجى تسجيل الدخول'},401);if(!company)return reply({error:'اختر شركة محددة'},400);
 const params=new URL(req.url).searchParams,n=params.get('number'),before=params.get('before'),latestScenario=params.get('latestScenario');
 if(latestScenario&&(n||before||!/^[-_a-zA-Z0-9]{1,160}$/.test(latestScenario)))return reply({error:'مرجع الدراسة غير صالح'},400);
 const {url,headers}=query(token,company,n||latestScenario?complete:metadata);
 if(latestScenario){url.searchParams.set('scenario_id','eq.'+latestScenario);url.searchParams.set('order','quote_number.desc');url.searchParams.set('limit','1');}
 else if(n){if(!/^\d{1,17}$/.test(n))return reply({error:'المرجع غير صالح'},400);url.searchParams.set('quote_number','eq.'+n);}
 else{if(before){if(!/^\d{1,17}$/.test(before))return reply({error:'المرجع غير صالح'},400);url.searchParams.set('quote_number','lt.'+before);}url.searchParams.set('order','quote_number.desc');url.searchParams.set('limit','51');}
 const data=await listResponse(await fetch(url,{headers,cache:'no-store'}));
 if(latestScenario)return data.length===1&&data[0].snapshot?.approval?.approved===true?reply({quote:data[0]}):reply({error:'لا يوجد عرض معتمد لهذه الدراسة؛ احفظ وراجع واعتمد العرض أولًا.'},404);
 if(n)return data.length===1?reply({quote:data[0]}):reply({error:'عرض السعر غير متاح في نطاق حسابك'},404);
 return reply({quotes:data.slice(0,50),more:data.length>50});
}catch(e){return reply({error:e.message||'تعذر تحميل عروض الأسعار'},503);}}
export async function POST(req){try{if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'مصدر الطلب غير صالح'},403);const token=await access(),company=companyKey(req);if(!token)return reply({error:'يرجى تسجيل الدخول'},401);if(!company)return reply({error:'اختر شركة محددة قبل إصدار العرض'},400);
const raw=await req.text();if(new TextEncoder().encode(raw).length>1450000)return reply({error:'حجم عرض السعر أكبر من المسموح'},413);let input;try{input=JSON.parse(raw)}catch{return reply({error:'بيانات الطلب غير صالحة'},400);}if(!validQuoteSnapshot(input?.snapshot)||typeof input.requestKey!=='string'||!/^[a-zA-Z0-9-]{8,100}$/.test(input.requestKey))return reply({error:'راجع اسم الدراسة والسيناريو وبيانات الحصر'},400);
// An issued quote is a reviewed snapshot of the user's saved draft. Recompute all amounts server-side.
const existing=query(token,company,complete);existing.url.searchParams.set('request_key','eq.'+input.requestKey);
const already=await listResponse(await fetch(existing.url,{headers:existing.headers,cache:'no-store'}));
if(already.length===1)return reply({quote:already[0],replayed:true});
if(input.reviewed!==true||!Number.isInteger(input.revision)||input.revision<1)return reply({error:'احفظ الدراسة وراجع العرض قبل الاعتماد'},400);
const draftUrl=new URL(process.env.SUPABASE_URL+'/rest/v1/maskan_mep_drafts');
draftUrl.searchParams.set('company','eq.'+company);draftUrl.searchParams.set('revision','eq.'+input.revision);draftUrl.searchParams.set('select','payload,revision');
const saved=await listResponse(await fetch(draftUrl,{headers:existing.headers,cache:'no-store'}));
const savedProject=saved.length===1?saved[0].payload?.projects?.find(p=>p.id===input.snapshot.project.id):null;
const savedScenario=savedProject?.scenarios?.find(s=>s.id===input.snapshot.scenario.id);
if(!savedScenario)return reply({error:'تغيرت الدراسة المحفوظة أو لم تحفظ؛ أعد المراجعة قبل الاعتماد'},409);
if(!savedScenario.quoteKind||savedScenario.quoteKind===RIAH_MEP_KIND){const basket=await fetchPriceBasket(existing.headers);if(!validBasketLinks({projects:[{scenarios:[savedScenario]}]},basket))return reply({error:'تغير سعر مرتبط بسلة الأسعار؛ حدّث الدراسة واحفظها وراجعها قبل الاعتماد'},409);}
const snapshot=quoteSnapshot(savedProject,savedScenario);
const fail=quoteIssueError(snapshot);
if(fail||canonical(snapshot)!==canonical(input.snapshot))return reply({error:fail||'تغير العرض بعد المراجعة؛ احفظه وراجعه مجددًا'},409);
const s=snapshot.scenario,p=snapshot.project;
if((s.quoteKind===RIAH_QUOTE_KIND||s.quoteKind===RIAH_MEP_KIND)&&!isRiahCompany(company))return reply({error:'نموذج رياح الإعمار مخصص للشركة فقط'},403);
const {url,headers}=query(token,company,complete);url.searchParams.delete('company');
const body={company,request_key:input.requestKey,scenario_id:s.id,study_name:p.name,scenario_name:s.quoteKind===RIAH_MEP_KIND?RIAH_MEP_TITLE:s.quoteKind===RIAH_QUOTE_KIND?RIAH_QUOTE_TITLE:s.quoteKind==='concealed-hvac'?'عرض سعر التكييف المخفي':s.title,client_name:p.client||'',snapshot:{...snapshot,approval:{reviewed:true,approved:true,approved_at:new Date().toISOString(),draft_revision:input.revision}}};
const res=await fetch(url,{method:'POST',headers,body:JSON.stringify(body),cache:'no-store'});if(res.status===409){const existing=query(token,company,complete);existing.url.searchParams.set('request_key','eq.'+input.requestKey);const rows=await listResponse(await fetch(existing.url,{headers:existing.headers,cache:'no-store'}));if(rows.length===1)return reply({quote:rows[0],replayed:true});return reply({error:'تعارض في إصدار العرض'},409);}
if(!res.ok)return reply({error:res.status===401?'انتهت جلسة الدخول':res.status===403?'الحساب غير مخول بإصدار العرض لهذه الشركة':'تعذر إصدار العرض؛ أعد المحاولة بنفس الطلب'},res.status===401?401:res.status===403?403:503);
const rows=await res.json();return Array.isArray(rows)&&rows.length===1?reply({quote:rows[0]}):reply({error:'تعذر تأكيد الإصدار؛ أعد المحاولة'},503);
}catch{return reply({error:'تعذر تأكيد إصدار العرض؛ أعد المحاولة دون تكرار الطلب'},503);}}



