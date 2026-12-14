// Application-level evidence projection. The upstream runtime and model are not factual authorities.
import {replay} from './reference-evidence.mjs';
const EXPECTED={
 'https://evidencebridge-climate-a.pages.dev':{publisher:'NASA GISTEMP',source:'https://www.nasa.gov/news-release/temperatures-rising-nasa-confirms-2024-warmest-year-on-record/'},
 'https://evidencebridge-climate-b.pages.dev':{publisher:'NOAA NCEI',source:'https://www.noaa.gov/news/2024-was-worlds-warmest-year-on-record'}
};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
const eq=(a,b)=>canonical(a)===canonical(b);
const validPeriod=x=>typeof x==='string'&&/^\d{4}-\d{4}$/.test(x);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const value=(v,approx=false)=> (approx?'approximately ':'')+String(v)+' degC anomaly';
function validRecord(r,origin){
 const e=EXPECTED[origin];
 return !!e&&r?.publisher===e.publisher&&r.source===e.source&&r.synthetic===false&&r.recordKind==='published_report_snapshot'&&r.indicator==='global_surface_temperature_anomaly'&&r.geography==='global land and ocean'&&r.period==='2024'&&r.unit==='degC anomaly'&&validPeriod(r.baseline)&&finite(r.value)&&Array.isArray(r.references)&&r.references.length<=4&&r.references.every(v=>v&&typeof v==='object'&&v.source===e.source&&v.kind==='published_estimate'&&validPeriod(v.baseline)&&finite(v.value)&&typeof v.approximate==='boolean'&&['indicator','geography','period','unit','method','revision'].every(k=>v[k]===r[k]));
}
function recordText(r){
 const lines=['**Attributed record: '+r.publisher+'**','Original published value: '+value(r.value)+' (baseline '+r.baseline+').'];
 for(const v of r.references)lines.push('Separate published reference estimate: '+value(v.value,v.approximate)+' (baseline '+v.baseline+').');
 lines.push('Source: '+r.source,'Manually transcribed 2024 report snapshot; not a live feed. No direct comparison is authorized by an individual record.');
 return lines.join('\n\n');
}
function comparisonText(r){
 if(!r||!['incompatible','unverified','comparable'].includes(r.status))return 'No completed comparison receipt is available. Use Compare and explicitly allow the paired read first.';
 try{
  if(r.receiptVersion!=='evidencebridge/1'||!Array.isArray(r.inputs)||r.inputs.length!==2||r.synthetic!==false||!eq(replay(r),r))throw Error();
  const used=new Set();
  for(const x of r.inputs){
   const origin=Object.keys(EXPECTED).find(k=>EXPECTED[k].publisher===x.publisher);
   if(!origin||used.has(origin)||!validRecord(x,origin))throw Error();
   used.add(origin);
  }
  if(r.status!=='comparable'&&r.difference!==null)throw Error();
  const lines=['**Approved comparison receipt**','Direct status: '+r.status+'.','Original published values (different measurement definitions):'];
  for(const x of r.inputs)lines.push('- '+x.publisher+': '+value(x.value)+' (baseline '+x.baseline+').');
  lines.push('Common reference status: '+r.alignment.status+'.');
  if(r.alignment.status==='reference_aligned'){
   if(r.alignment.difference!==null)throw Error();
   lines.push('Separate source-published estimates on the common reference:');
   for(const pair of r.alignment.references){
    if(!validPeriod(pair.baseline)||pair.difference!==null)throw Error();
    lines.push('Baseline '+pair.baseline+':');
    for(const v of pair.values)lines.push('- '+v.publisher+': '+value(v.value,v.approximate)+'.');
   }
   lines.push('These are published estimates, not a conversion. Shared reference does not establish equivalent methods or independent evidence.');
  }
  if(r.status==='comparable')lines.push('Difference (first minus second): '+value(r.difference)+'.');
  else lines.push('No numeric difference is calculated.');
  if(r.conflicts.length)lines.push('Conflicting metadata fields: '+r.conflicts.map(x=>x.field).filter(x=>/^[a-z_]+$/.test(x)).join(', ')+'.');
  for(const x of r.inputs)lines.push(x.publisher+' source: '+x.source);
  lines.push('Receipt replay checks declared metadata, not source authenticity or statistical independence.');
  return lines.join('\n\n');
 }catch{return 'The comparison receipt could not be verified. No numerical conclusion is shown. Run Compare again.'}
}
export function projectEvidence(captures,current,origin){
 const receipts=captures.filter(c=>c?.status==='succeeded');
 const comparisons=receipts.filter(c=>c.name==='get_comparison'&&c.origin===origin);
 if(comparisons.length){
  if(comparisons.some(c=>!eq(c.result,current)))return 'The comparison receipt changed during this turn. Run Compare again; no conclusion is shown.';
  return comparisonText(current);
 }
 const records=receipts.filter(c=>c.name==='get_record'&&validRecord(c.result,c.origin));
 // Prefer the actually read peer record for peer turns; never infer from agent prose.
 const peer=records.filter(c=>c.origin!==origin);
 const selected=peer.length?peer:records.filter(c=>c.origin===origin);
 if(selected.length&&selected.every(c=>eq(c.result,selected[0].result)))return recordText(selected[0].result);
 return 'No verified data action completed in this turn. Ask for this publisher or the paired publisher record, or use Compare to create an approved comparison receipt. No comparison is inferred.';
}
export function installEvidenceProjection(engine,readComparison,origin){
 if(!own(EXPECTED,origin)||!engine?.actions?.execute||!engine?.runTurn)throw Error('Evidence projection unavailable');
 const execute=engine.actions.execute.bind(engine.actions),run=engine.runTurn.bind(engine);
 let active=null;
 engine.actions.execute=async function(plan,...args){
  const capture=active,receipts=await execute(plan,...args);
  if(capture&&capture===active&&Array.isArray(receipts)){
   for(let i=0;i<receipts.length;i++){
    const e=plan[i]?.entry,r=receipts[i];
    if(!e||e.effect!=='read'||r?.action!==e.ref||!['get_record','get_comparison'].includes(e.name))continue;
    try{capture.push({name:e.name,origin:new URL(e.base).origin,status:r.status,result:structuredClone(r.result)})}catch{}
   }
  }
  return receipts;
 };
 engine.runTurn=async function(...args){
  if(active!==null)throw Error('Finish the current evidence turn first.');
  const capture=[];active=capture;
  try{
   // An aborted/failed run cannot promote partially captured evidence.
   const raw=await run(...args);
   const text=projectEvidence(capture,readComparison(),origin);
   // No model-authored answer, CRUSE widget or private-data display in the public result.
   // Preserve actual runtime trace; developer trace contains unverified model output.
   const {presentation,privateData,slyData,...result}=raw;
   const last=engine.history?.at(-1);
   if(last?.role==='assistant')last.content=text;
   engine.actionPresentations?.delete(raw.turnId);
   return {...result,text,presentation:undefined,privateData:undefined,slyData:undefined};
  }finally{active=null;}
 };
}
