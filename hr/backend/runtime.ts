// @ts-nocheck
import postgres from 'npm:postgres@3.4.5';
import {AsyncLocalStorage} from 'node:async_hooks';
const sql=postgres(Deno.env.get('SUPABASE_DB_URL')!,{max:2,prepare:false,idle_timeout:20});
export const context=new AsyncLocalStorage();
export const currentUser=()=>context.getStore();
export function translate(input){let q=input.replace(/INSERT OR IGNORE INTO/gi,'INSERT INTO').replace(/json_extract\(data,'\$\.([a-z_]+)'\)/g,(_,key)=>key==='balance_deducted'?"(CASE WHEN data::jsonb->>'balance_deducted' IS NULL THEN NULL WHEN data::jsonb->>'balance_deducted' IN ('true','1') THEN 1 ELSE 0 END)":`(data::jsonb->>'${key}')`);let n=0,out='',quoted=false;for(let i=0;i<q.length;i++){const c=q[i];if(c==="'"){out+=c;if(quoted&&q[i+1]==="'"){out+=q[++i];continue;}quoted=!quoted;}else out+=c==='?'&&!quoted?'$'+(++n):c;}if(/INSERT OR IGNORE/i.test(input))out+=' ON CONFLICT DO NOTHING';return out;}
class Statement{constructor(q,args=[]){this.q=q;this.args=args;}bind(...args){return new Statement(this.q,args);}async all(){return (await DB.batch([this]))[0];}async first(){return (await this.all()).results[0]??null;}async run(){return this.all();}async read(){return (await DB.readBatch([this]))[0];}async readFirst(){return (await this.read()).results[0]??null;}}
const transactionContext=new AsyncLocalStorage();
async function transaction(work){
 if(transactionContext.getStore())return work();
 return sql.begin(async tx=>{
  await tx`select set_config('search_path','hr,pg_catalog',true)`;
  await tx`select pg_advisory_xact_lock(75839421)`;
  return transactionContext.run(tx,work);
 });
}
// Pure read paths use a consistent PostgreSQL snapshot without queuing behind payroll writes.
// Explicit READ ONLY guards against any accidental mutation. Existing write transactions retain
// their advisory lock, and nested reads always reuse the current transaction.
async function readTransaction(work){
 if(transactionContext.getStore())return work();
 return sql.begin(async tx=>{
  await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY`;
  await tx`select set_config('search_path','hr,pg_catalog',true)`;
  return transactionContext.run(tx,work);
 });
}
async function runStatements(stmts){
 const tx=transactionContext.getStore(),results=[];
 for(const statement of stmts){
  const result=await tx.unsafe(translate(statement.q),statement.args);
  const rows=Array.from(result).map(row=>{
   for(const column of result.columns||[]){
    if(column.type!==20||row[column.name]===null)continue;
    const value=Number(row[column.name]);
    if(!Number.isSafeInteger(value))throw Error('Integer out of range');
    row[column.name]=value;
   }
   return row;
  });
  results.push({results:rows,meta:{changes:result.count}});
 }
 return results;
}
const DB={prepare:q=>new Statement(q),transaction,readTransaction,batch:stmts=>transaction(()=>runStatements(stmts)),readBatch:stmts=>readTransaction(()=>runStatements(stmts))};
const BUCKET={async put(key,bytes){await sql`insert into hr.blobs(key,bytes) values(${key},${new Uint8Array(bytes)}) on conflict(key) do update set bytes=excluded.bytes`;},async get(key){const rows=await sql`select bytes from hr.blobs where key=${key}`;return rows.length?{body:new Uint8Array(rows[0].bytes)}:null;},async delete(key){await sql`delete from hr.blobs where key=${key}`;}};
export const env={DB,BUCKET};

export async function sessionActive(sid,uid){if(!sid)return false;return (await sql`select 1 from auth.sessions where id=${sid} and user_id=${uid} and (not_after is null or not_after>now())`).length>0;}

// Fresh server-verified session + member, in one database round trip; never cache across requests.
export async function sessionMember(sid,uid,email){
 if(!sid)return {session_active:false,member:null};
 const rows=await sql`SELECT EXISTS(SELECT 1 FROM auth.sessions WHERE id=${sid} AND user_id=${uid} AND (not_after IS NULL OR not_after>now())) AS session_active, (SELECT row_to_json(m) FROM hr.members m WHERE m.email=${String(email).toLowerCase()} LIMIT 1) AS member`;
 return rows[0]||{session_active:false,member:null};
}
