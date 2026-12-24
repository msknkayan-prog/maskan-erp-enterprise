import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gatewayDraftCredential,localDraftTemplate,validDraft} from '../lib/hr-draft.mjs';
const input={kind:'leave',label:'الملاحظات',original:'إجازة سنوية مدفوعة غير مخصومة',instructions:'صياغة موجزة',facts:'نوع الإجازة سنوية، من 2026-12-13، إلى 2026-12-14'};
test('Vercel function authenticates using runtime rotating OIDC token',()=>{
 assert.equal(gatewayDraftCredential(new Headers({'x-vercel-oidc-token':'runtime-token'}),{}),'runtime-token');
 assert.equal(gatewayDraftCredential(new Headers({'x-vercel-oidc-token':'fresh'}),{VERCEL_OIDC_TOKEN:'stale'}),'fresh');
});
test('explicit server key and local environment fallback remain supported',()=>{
 assert.equal(gatewayDraftCredential(new Headers({'x-vercel-oidc-token':'runtime'}),{AI_GATEWAY_API_KEY:'server-key'}),'server-key');
 assert.equal(gatewayDraftCredential(new Headers(),{VERCEL_OIDC_TOKEN:'local'}),'local');
 assert.equal(gatewayDraftCredential(new Headers(),{}),'');
});
test('local template is grounded in facts and never invents approval, includes dates and preserves original',()=>{
 assert.equal(validDraft(input),true);
 const draft=localDraftTemplate(input);
 assert.match(draft,/2026-12-13/);assert.match(draft,/2026-12-14/);assert.ok(draft.includes(input.original));
 assert.ok(!draft.includes(input.instructions));assert.ok(!draft.includes('معتمد'));assert.ok(!draft.includes('استحقاق'));
 assert.equal(localDraftTemplate({...input,kind:'invalid'}),'');
});
test('server still checks authenticated actor before accessing credential; local text requires explicit review and insertion',()=>{
 const route=readFileSync(new URL('../app/api/hr-draft/route.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/draft-field.jsx',import.meta.url),'utf8');
 assert.ok(route.indexOf('if (!withinLimit(actor))')<route.indexOf('gatewayDraftCredential(request.headers,process.env)'));
 assert.ok(route.includes("store:false"));
 assert.ok(ui.includes('استخدام قالب محلي بدون اتصال'));
 assert.ok(ui.includes('قالب محلي غير مولّد بالذكاء الاصطناعي'));
 assert.ok(ui.includes('onInsert(suggestion.trim());onClose()'));
});
