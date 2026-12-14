import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker,{MODEL,MAX_BYTES,MAX_COMPLETION,DAILY,PER_CLIENT,validate,reserve,DailyBudget} from './p21-gateway.mjs';
import {TOOLS} from './p21-tool-contract.mjs';
import {LlmClient} from './sites/a/runtime/llm.js';
const origin='https://evidencebridge-climate-a.pages.dev';
const url='https://candidate.example/v1/chat/completions';
const base=()=>({model:MODEL,messages:[{role:'system',content:'Read only.'},{role:'user',content:'Read the record.'}],stream:true,tools:[structuredClone(TOOLS.website_get_record)],tool_choice:'auto'});
const tc=(name='website_get_record',args='{}')=>({id:'c1',type:'function',function:{name,arguments:args}});
const answer=(message={content:'Read-only reply'},finish_reason='stop')=>({model:MODEL,choices:[{message,finish_reason}],usage:{total_tokens:30}});
function req(body=base(),h={},method='POST',path=url){
 return new Request(path,{method,headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',...h},...(method==='POST'?{body:typeof body==='string'?body:JSON.stringify(body)}:{})});
}
function env(reply=answer(),status=204){
 const calls=[],admissions=[];
 const e={AI:{run:async(model,input)=>{calls.push({model,input});if(reply instanceof Error)throw reply;return reply}},BUDGET:{idFromName:n=>n,get:n=>({fetch:async(u,opts)=>{admissions.push({n,client:JSON.parse(opts.body).client});return new Response(null,{status})}})}};
 return {e,calls,admissions};
}
function db(){
 const d=new DatabaseSync(':memory:');
 return {close:()=>d.close(),sql:{exec:(q,...params)=>{const s=d.prepare(q);return q.startsWith('SELECT')?{toArray:()=>s.all(...params)}:s.run(...params)}},transactionSync:fn=>{d.exec('BEGIN IMMEDIATE');try{const result=fn();d.exec('COMMIT');return result}catch(e){d.exec('ROLLBACK');throw e}}};
}
test('captured exact five tool definitions accepted',()=>{const b=base();b.tools=Object.values(TOOLS);assert.equal(validate(b).names.size,5)});
test('unsupported model, stream, extra parameter rejected',()=>{for(const change of [{model:'paid'},{stream:false},{max_tokens:999999},{temperature:1},{provider:'other'}])assert.equal(validate({...base(),...change}),null)});
test('tool schema mutation and duplicate rejected',()=>{let b=base();b.tools[0].function.description='changed';assert.equal(validate(b),null);b=base();b.tools.push(b.tools[0]);assert.equal(validate(b),null)});
test('unknown tool and wrong arguments rejected',()=>{for(const c of [tc('shell'),tc('website_get_record','{"type":"object"}'),tc('publisher_a','{}')]){const b=base();b.messages.push({role:'assistant',content:'',tool_calls:[c]},{role:'tool',tool_call_id:c.id,name:c.function.name,content:'result'});assert.equal(validate(b),null)}});
test('valid tool round trip',()=>{const b=base();b.messages.push({role:'assistant',content:null,tool_calls:[tc()]},{role:'tool',tool_call_id:'c1',name:'website_get_record',content:'record'});assert.ok(validate(b))});
test('orphan or wrong tool result rejected',()=>{for(const name of ['website_get_record','publisher_a']){const b=base();if(name==='publisher_a')b.messages.push({role:'assistant',content:'',tool_calls:[tc()]});b.messages.push({role:'tool',tool_call_id:'c1',name,content:'record'});assert.equal(validate(b),null)}});
test('history pending call and long input rejected',()=>{let b=base();b.messages.push({role:'assistant',content:'',tool_calls:[tc()]});assert.equal(validate(b),null);b=base();b.messages[1].content='a'.repeat(2001);assert.equal(validate(b),null)});
test('allowed preflight without inference',async()=>{const {e,calls,admissions}=env();const r=await worker.fetch(req(undefined,{},'OPTIONS'),e);assert.equal(r.status,204);assert.equal(r.headers.get('access-control-allow-origin'),origin);assert.equal(calls.length+admissions.length,0)});
test('bad origin, key, path, method rejected pre-admission',async()=>{const {e,calls,admissions}=env();for(const [r,status] of [[req(base(),{Origin:'https://elsewhere.example'}),403],[req(base(),{Authorization:'Bearer demo'}),400],[req(base(),{},'POST','https://candidate.example/other'),404],[req(undefined,{},'GET'),405]])assert.equal((await worker.fetch(r,e)).status,status);assert.equal(calls.length+admissions.length,0)});
test('oversized body and malformed JSON rejected pre-admission',async()=>{const {e,calls,admissions}=env();for(const s of ['{',' '.repeat(MAX_BYTES+1)])assert.equal((await worker.fetch(req(s),e)).status,400);assert.equal(calls.length+admissions.length,0)});
test('missing bindings fail closed',async()=>{assert.equal((await worker.fetch(req(),{})).status,503)});
test('quota rejection never invokes AI',async()=>{const {e,calls,admissions}=env(answer(),429);assert.equal((await worker.fetch(req(),e)).status,429);assert.equal(admissions.length,1);assert.equal(calls.length,0)});
test('budget failure never invokes AI',async()=>{const {e,calls}=env(answer(),503);assert.equal((await worker.fetch(req(),e)).status,503);assert.equal(calls.length,0)});
test('fixed AI settings and real runtime SSE reader',async()=>{const {e,calls,admissions}=env(answer({content:null,tool_calls:[tc()]},'tool_calls'));const r=await worker.fetch(req(),e);assert.equal(r.status,200);assert.equal(calls.length,1);assert.equal(calls[0].model,MODEL);assert.equal(calls[0].input.max_completion_tokens,MAX_COMPLETION);assert.equal(calls[0].input.stream,false);assert.match(admissions[0].client,/^[0-9a-f]{64}$/);assert.equal(r.headers.get('x-nsdeploy-llm-route'),'workers-ai');const c=new LlmClient({baseUrl:'https://candidate.example/v1',publisherFunded:true});const parsed=await c._readSse(r);assert.equal(parsed.finishReason,'tool_calls');assert.deepEqual(parsed.toolCalls,[tc()]);assert.equal(parsed.model,MODEL)});
test('final text parsed by real runtime SSE reader',async()=>{const {e}=env(answer());const r=await worker.fetch(req(),e);const c=new LlmClient({baseUrl:'https://candidate.example/v1',publisherFunded:true});const parsed=await c._readSse(r);assert.equal(parsed.content,'Read-only reply');assert.equal(parsed.finishReason,'stop')});
test('bad model output rejected, no fallback',async()=>{for(const reply of [answer({content:null,tool_calls:[tc('shell')]},'tool_calls'),answer({content:null,tool_calls:[tc('publisher_a','{"request":"hi"}')]},'tool_calls'),answer({content:null,tool_calls:[tc('website_get_record','{"type":"object"}')]},'tool_calls'),new Error('provider failed'),{response:'unknown shape'}]){const {e,calls}=env(reply);assert.equal((await worker.fetch(req(),e)).status,503);assert.equal(calls.length,1)}});
test('SQLite global and per-client quota, UTC reset',()=>{const s=db();try{for(let i=0;i<PER_CLIENT;i++)assert.equal(reserve(s,'2026-12-14','a'),true);assert.equal(reserve(s,'2026-12-14','a'),false);for(let i=PER_CLIENT;i<DAILY;i++)assert.equal(reserve(s,'2026-12-14','b'),true);assert.equal(reserve(s,'2026-12-14','c'),false);assert.equal(reserve(s,'2026-12-15','a'),true);assert.equal(s.sql.exec('SELECT count(*) AS n FROM counters WHERE day=?','2026-12-14').toArray()[0].n,0)}finally{s.close()}});
test('SQLite budget object rejects invalid caller hash',async()=>{const s=db();try{const o=new DailyBudget({storage:s});const response=await o.fetch(new Request('https://budget.internal/reserve',{method:'POST',body:JSON.stringify({client:'not-a-hash'})}));assert.equal(response.status,400)}finally{s.close()}});
