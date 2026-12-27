import test from 'node:test';
import assert from 'node:assert/strict';
import {File} from 'node:buffer';
import {webcrypto} from 'node:crypto';
import {uploadContractAttachment,CONTRACT_ATTACHMENT_MAX,CONTRACT_ATTACHMENT_PART} from '../lib/contract-attachment-upload.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const params=new URLSearchParams({action:'upload_import_review',review_id:'demo',document_type:'contract',name:'test.pdf'});
const fileOf=size=>{const payload=new Uint8Array(size);payload.set([37,80,68,70,45]);for(let i=5;i<size;i++)payload[i]=i%251;return new File([payload],'test.pdf',{type:'application/pdf'});};
test('original 11 MiB PDF is sent in bounded parts, exactly reassembled and only then committed',async()=>{
 const file=fileOf(11*1024*1024+31),chunks=[];let commits=0;
 const result=await uploadContractAttachment(file,params,async(url,init)=>{
  const p=new URL(url,'https://example.invalid').searchParams;
  assert.equal(p.get('review_id'),'demo');
  const phase=p.get('upload_phase');
  if(phase==='part'){
   assert.equal(Number(p.get('upload_part')),chunks.length);assert.ok(init.body.size<=CONTRACT_ATTACHMENT_PART);
   chunks.push(await init.body.arrayBuffer());
  }else{assert.equal(phase,'commit');commits++;assert.equal(init.body.size,0);assert.deepEqual(Buffer.concat(chunks.map(a=>Buffer.from(a))),Buffer.from(await file.arrayBuffer()));}
  return Response.json({ok:true,id:'saved'});
 });
 assert.equal(result.id,'saved');assert.equal(commits,1);assert.equal(chunks.length,6);
});
test('small legacy attachment uses original API without staging',async()=>{
 const result=await uploadContractAttachment(fileOf(1024),params,async(url,init)=>{assert.equal(new URL(url,'https://example.invalid').searchParams.get('upload_phase'),null);assert.equal(init.body.size,1024);return Response.json({ok:true,id:'small'})});
 assert.equal(result.id,'small');
});
test('oversize file fails before network access, interrupted upload aborts without commit',async()=>{
 await assert.rejects(uploadContractAttachment(fileOf(CONTRACT_ATTACHMENT_MAX+1),params,()=>assert.fail()),/25 ميجابايت/);
 const phases=[];
 await assert.rejects(uploadContractAttachment(fileOf(5*1024*1024),params,async(url)=>{
 const p=new URL(url,'https://example.invalid').searchParams;phases.push(p.get('upload_phase'));
 if(p.get('upload_part')==='1')return Response.json({error:'upload interrupted'},{status:400});
 return Response.json({ok:true});
 }),/upload interrupted/);
 assert.deepEqual(phases,['part','part','abort']);
});
