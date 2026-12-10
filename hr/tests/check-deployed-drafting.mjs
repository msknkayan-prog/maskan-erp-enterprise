// Run explicitly in the deployment environment to check its own gateway access.
import assert from 'node:assert/strict';
import {generationInput} from '../lib/hr-draft.mjs';

const token=process.env.AI_GATEWAY_API_KEY||process.env.VERCEL_OIDC_TOKEN;
assert.ok(token,'Missing project AI Gateway authentication');
const response=await fetch('https://ai-gateway.vercel.sh/v1/responses',{
  method:'POST',
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  signal:AbortSignal.timeout(30000),
  body:JSON.stringify({
    model:process.env.HR_DRAFT_MODEL||'google/gemini-2.5-flash-lite',
    store:false,
    max_output_tokens:700,
    input:generationInput({kind:'leave',label:'طلب إجازة تجريبي',original:'',facts:'',instructions:'طلب إجازة ليوم واحد'})
  })
});
assert.ok(response.ok,'HR AI Gateway returned HTTP '+response.status);
const result=await response.json();
const text=result.output_text||result.output?.flatMap(item=>(item.content||[]).filter(part=>part.type==='output_text').map(part=>part.text)).join(' ');
assert.notEqual(result.status,'incomplete');
assert.match(text,/[ء-ي]/);
console.log('HR_DRAFT_LIVE_ARABIC_OK');
