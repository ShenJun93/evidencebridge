// EvidenceBridge candidate gateway. No generic provider proxy, no secrets, no external fetch.
import { TOOLS } from './p21-tool-contract.mjs';
export const MODEL='@cf/zai-org/glm-4.7-flash';
export const MAX_BYTES=16384, MAX_COMPLETION=1024, DAILY=30, PER_CLIENT=16;
const ORIGINS=new Set(['https://evidencebridge-climate-a.pages.dev','https://evidencebridge-climate-b.pages.dev']);
const enc=new TextEncoder();
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const keysOnly=(o,allowed)=>obj(o)&&Object.keys(o).every(k=>allowed.includes(k));
const textOK=(v,max)=>typeof v==='string'&&enc.encode(v).length<=max;
function canonical(x){if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';if(obj(x))return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';return JSON.stringify(x);}
function validArgs(name,raw){
  if(!textOK(raw,8192))return false;
  let v;try{v=JSON.parse(raw||'{}')}catch{return false}
  if(!obj(v))return false;
  if(name==='website_get_record'||name==='website_get_comparison')return Object.keys(v).length===0;
  if(name==='publisher_a'||name==='publisher_b')return keysOnly(v,['request'])&&textOK(v.request,1200)&&v.request.trim().length>0;
  if(name==='render_cruse')return keysOnly(v,['presentation'])&&keysOnly(v.presentation,['version','components'])&&v.presentation.version===1&&Array.isArray(v.presentation.components)&&v.presentation.components.length>=1&&v.presentation.components.length<=8&&v.presentation.components.every(obj);
  return false;
}
function callOK(c){
  return keysOnly(c,['id','type','function'])&&textOK(c.id,128)&&c.id.length>0&&c.type==='function'&&keysOnly(c.function,['name','arguments'])&&own(TOOLS,c.function.name)&&validArgs(c.function.name,c.function.arguments);
}
export function validate(body){
  if(!keysOnly(body,['model','messages','stream','tools','tool_choice'])||body.model!==MODEL||body.stream!==true||!Array.isArray(body.messages)||body.messages.length<2||body.messages.length>20)return null;
  const ms=body.messages;
  if(ms[0].role!=='system'||!ms.some(m=>m?.role==='user'))return null;
  const pending=new Map(), seen=new Set();
  for(const m of ms){
    if(!obj(m)||!['system','user','assistant','tool'].includes(m.role))return null;
    if(m.role==='system'||m.role==='user'){
      if(pending.size||!keysOnly(m,['role','content'])||!textOK(m.content,m.role==='system'?10000:2000))return null;
    }else if(m.role==='assistant'){
      if(pending.size||!keysOnly(m,['role','content','tool_calls'])||!(m.content===null||textOK(m.content,6000)))return null;
      if(own(m,'tool_calls')){
        if(!Array.isArray(m.tool_calls)||m.tool_calls.length>3)return null;
        for(const c of m.tool_calls){if(!callOK(c)||seen.has(c.id))return null;pending.set(c.id,c.function.name);seen.add(c.id)}
      }
    }else{
      if(!keysOnly(m,['role','content','name','tool_call_id'])||!textOK(m.content,11000)||pending.get(m.tool_call_id)!==m.name||!pending.has(m.tool_call_id))return null;
      pending.delete(m.tool_call_id);
    }
  }
  if(pending.size)return null;
  const tools=body.tools??[];
  if(!Array.isArray(tools)||tools.length>5||(tools.length?body.tool_choice!=='auto':own(body,'tool_choice')&&body.tool_choice!=='auto'))return null;
  const names=new Set();
  for(const t of tools){
    const n=t?.function?.name;
    if(!own(TOOLS,n)||names.has(n)||canonical(t)!==canonical(TOOLS[n]))return null;
    names.add(n);
  }
  return {messages:ms,tools,names};
}
async function limitedJSON(req){
  if(!req.body)throw Error('body');
  const length=req.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_BYTES))throw Error('size');
  const reader=req.body.getReader(), chunks=[];let total=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BYTES){await reader.cancel();throw Error('size')}chunks.push(value)}}
  finally{reader.releaseLock()}
  const data=new Uint8Array(total);let off=0;for(const c of chunks){data.set(c,off);off+=c.byteLength}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
}
function headers(origin){return {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type','Access-Control-Expose-Headers':'X-Nsdeploy-LLM-Route','Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};}
function fail(msg,status,origin){return new Response(msg,{status,headers:{...(ORIGINS.has(origin)?headers(origin):{}),'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});}
function sse(response,names,origin){
  // Use documented non-streaming OpenAI-shaped response; emit compatible SSE.
  const c=response?.choices?.[0],m=c?.message;
  if(!m||!['stop','tool_calls','length'].includes(c.finish_reason)||!textOK(response.model,256)||!response.model)throw Error('provider shape');
  const calls=m.tool_calls??[];
  if(!Array.isArray(calls)||calls.length>3||calls.some(x=>!callOK(x)||!names.has(x.function.name))||new Set(calls.map(x=>x.id)).size!==calls.length)throw Error('provider calls');
  if((calls.length>0)!==(c.finish_reason==='tool_calls'))throw Error('provider finish');
  if(m.content!==null&&m.content!==undefined&&!textOK(m.content,16000))throw Error('provider content');
  if(!calls.length&&typeof m.content!=='string')throw Error('provider content');
  const chunk={model:response.model,choices:[{index:0,delta:{role:'assistant',...(m.content?{content:m.content}:{}),...(calls.length?{tool_calls:calls.map((v,index)=>({...v,index}))}:{})},finish_reason:null}]};
  const finish={model:response.model,choices:[{index:0,delta:{},finish_reason:c.finish_reason}]};
  if(obj(response.usage)&&Number.isFinite(response.usage.total_tokens))finish.usage={total_tokens:response.usage.total_tokens};
  return new Response('data: '+JSON.stringify(chunk)+'\n\ndata: '+JSON.stringify(finish)+'\n\ndata: [DONE]\n\n',{headers:{...headers(origin),'Content-Type':'text/event-stream; charset=utf-8','X-Nsdeploy-LLM-Route':'workers-ai'}});
}
export function reserve(storage,day,client){
  return storage.transactionSync(()=>{
    const sql=storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS counters (day TEXT NOT NULL, client TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(day,client))');
    sql.exec('DELETE FROM counters WHERE day <> ?',day);
    const read=k=>sql.exec('SELECT n FROM counters WHERE day=? AND client=?',day,k).toArray()[0]?.n??0;
    if(read('global')>=DAILY||read(client)>=PER_CLIENT)return false;
    const add=k=>sql.exec('INSERT INTO counters(day,client,n) VALUES(?,?,1) ON CONFLICT(day,client) DO UPDATE SET n=n+1',day,k);
    add('global');add(client);return true;
  });
}
export class DailyBudget {
  constructor(ctx){this.ctx=ctx;}
  async fetch(req){
    if(req.method!=='POST')return new Response(null,{status:405});
    const {client}=await req.json();
    if(typeof client!=='string'||!/^([0-9a-f]{64})$/.test(client))return new Response(null,{status:400});
    const day=new Date().toISOString().slice(0,10);
    return new Response(null,{status:reserve(this.ctx.storage,day,client)?204:429});
  }
}
export default {async fetch(req,env){
  const origin=req.headers.get('Origin')||'';
  if(!ORIGINS.has(origin))return fail('Origin not allowed.',403,origin);
  if(new URL(req.url).pathname!=='/v1/chat/completions')return fail('Not found.',404,origin);
  if(req.headers.has('Authorization'))return fail('Do not send a key to this gateway.',400,origin);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:headers(origin)});
  if(req.method!=='POST')return fail('POST required.',405,origin);
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||'')||req.headers.has('Content-Encoding'))return fail('JSON required.',415,origin);
  let v;try{v=validate(await limitedJSON(req))}catch{return fail('Invalid or oversized JSON.',400,origin)}
  if(!v)return fail('Unsupported EvidenceBridge request. Start a new chat if history is too long.',400,origin);
  try{
    const ip=req.headers.get('CF-Connecting-IP');
    if(!ip||!textOK(ip,80)||!env.AI||!env.BUDGET)return fail('Free inference not available.',503,origin);
    const day=new Date().toISOString().slice(0,10);
    const digest=await crypto.subtle.digest('SHA-256',enc.encode(day+':'+ip));
    const client=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
    const gate=await env.BUDGET.get(env.BUDGET.idFromName('evidencebridge-daily-v1')).fetch('https://budget.internal/reserve',{method:'POST',body:JSON.stringify({client})});
    if(gate.status===429)return fail('Free demo allowance used. Use the no-key comparison or return after 00:00 UTC.',429,origin);
    if(gate.status!==204)return fail('Free inference temporarily unavailable.',503,origin);
    const input={messages:v.messages,stream:false,max_completion_tokens:MAX_COMPLETION,temperature:0.2,parallel_tool_calls:false,...(v.tools.length?{tools:v.tools,tool_choice:'auto'}:{})};
    const response=await env.AI.run(MODEL,input);
    return sse(response,v.names,origin);
  }catch{return fail('Free model unavailable or returned an unsupported response. No paid fallback.',503,origin);}
}};
