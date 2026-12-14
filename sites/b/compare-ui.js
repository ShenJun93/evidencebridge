import {record} from './record.js';
import {evaluate} from './reference-evidence.mjs';
import {saveComparison} from './comparison-receipt.mjs';
import {renderSummary} from './receipt-summary.mjs';
import {ActionBridgeClient} from './runtime/action-transport.js';
const ownOrigin="https://evidencebridge-climate-b.pages.dev";
const peerOrigin="https://evidencebridge-climate-a.pages.dev";
const panel=document.createElement('section');
panel.innerHTML='<h2>Compare published records — no AI required</h2><p>Read only the paired dataset after your approval. No AI provider is used for this comparison.</p><button id="compare-start">Compare with paired publisher</button><div id="compare-consent" hidden><p>Allow a read of the paired NASA GISTEMP snapshot?</p><button id="compare-allow">Allow read</button> <button id="compare-decline">Decline</button></div><div id="eb-summary" role="status" aria-live="polite"></div><details><summary>Machine-readable receipt</summary><pre id="compare-result">No comparison yet.</pre></details>';
document.querySelector('#compare-anchor').replaceWith(panel);
const start=panel.querySelector('#compare-start'), consent=panel.querySelector('#compare-consent'), result=panel.querySelector('#compare-result');
const summary=panel.querySelector('#eb-summary');
renderSummary(summary,{status:'not_run'});
function report(value){saveComparison(value);result.textContent=JSON.stringify(value,null,2);renderSummary(summary,value);}
start.onclick=()=>{consent.hidden=false;start.disabled=true;report({status:'pending_approval',difference:null})};
panel.querySelector('#compare-decline').onclick=()=>{consent.hidden=true;start.disabled=false;report({status:'cancelled',difference:null});};
panel.querySelector('#compare-allow').onclick=async()=>{
 consent.hidden=true;

 let client;
 try{
  if(location.origin!==ownOrigin)throw new Error('Unexpected publishing origin');
  client=new ActionBridgeClient(peerOrigin+'/bridge/action-bridge.html','Paired demo publisher');
  await client.connect();
  const catalog=await client.request('catalog');
  if(!catalog.some(x=>x.name==='get_record'&&x.effect==='read'))throw new Error('Read unavailable');
  const peer=await client.request('execute',{name:'get_record',args:{},requestId:crypto.randomUUID(),slyData:{}});
  report(evaluate(record,peer));
 }catch{report({status:'unverified',difference:null,reason:'Paired read failed'});}
 finally{client?.dispose();start.disabled=false;}
};


