import {installEvidenceProjection} from './evidence-projection.mjs';
import {readComparison} from './comparison-receipt.mjs';
import {record} from './record.js';
import {boot} from './runtime/index.js';
document.querySelector('#record').textContent=JSON.stringify(record,null,2);
try{const app=await boot('#agent-app',{originUrl:new URL('./',import.meta.url).href,sandboxWorkerUrl:new URL('./runtime/sandbox-worker.js',import.meta.url).href});installEvidenceProjection(app.engine,readComparison,location.origin);document.querySelector('#assistant-status').textContent='Runtime loaded. Free chat is available within the daily allowance.'}catch(e){document.querySelector('#assistant-status').textContent='Assistant unavailable; public demo data remains visible.';console.error(e)}
