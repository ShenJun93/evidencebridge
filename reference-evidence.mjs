import {compare} from './compare.mjs';
const fields=['publisher','source','indicator','geography','period','unit','method','revision','baseline','value','synthetic','recordKind'];
const matchFields=['indicator','geography','period','unit','method','revision'];
const text=x=>typeof x==='string'&&x.trim()!==''&&x.trim().toLowerCase()!=='unknown';
const valid=x=>typeof x==='number'&&Number.isFinite(x);
function snapshot(r){
  return {...Object.fromEntries(fields.filter(k=>Object.hasOwn(r??{},k)).map(k=>[k,r[k]])),references:Array.isArray(r?.references)?r.references.map(v=>Object.fromEntries([...matchFields,'baseline','value','source','kind','approximate'].filter(k=>Object.hasOwn(v??{},k)).map(k=>[k,v[k]]))):[]};
}
function references(r){
  if(r.indicator!=='global_surface_temperature_anomaly'||!text(r.baseline)||!valid(r.value))return [];
  if(!matchFields.every(k=>text(r[k])))return [];
  const list=[{baseline:r.baseline,value:r.value,source:r.source,kind:'original',approximate:false}];
  for(const v of r.references){
    if(v.kind!=='published_estimate'||!text(v.baseline)||!valid(v.value)||v.source!==r.source||typeof v.approximate!=='boolean'||!matchFields.every(k=>v[k]===r[k]))continue;
    list.push(v);
  }
  // Ambiguous duplicate reference labels are not usable.
  return list.filter(v=>list.filter(x=>x.baseline===v.baseline).length===1);
}
export function evaluate(a,b){
  const inputs=[snapshot(a),snapshot(b)];
  const direct=compare(...inputs);
  let alignment={status:'unavailable',references:[],difference:null,reason:'No eligible common published reference.'};
  const compatible=['indicator','geography','period','unit'].every(k=>text(inputs[0][k])&&inputs[0][k]===inputs[1][k]);
  if(compatible&&direct.unknown.length===0){
    const left=references(inputs[0]),right=references(inputs[1]);
    const pairs=left.flatMap(l=>right.filter(r=>r.baseline===l.baseline).map(r=>({baseline:l.baseline,values:[l,r].map((v,i)=>({publisher:inputs[i].publisher,value:v.value,source:v.source,approximate:v.approximate,kind:v.kind})),difference:null}))).sort((a,b)=>a.baseline.localeCompare(b.baseline));
    if(pairs.length)alignment={status:'reference_aligned',references:pairs,difference:null,reason:'Published values share a reference period. Method and revision equivalence are not established; no subtraction or conversion is performed.'};
  }
  return {...direct,alignment,receiptVersion:'evidencebridge/1',inputs,synthetic:inputs.some(x=>x.synthetic!==false)};
}
export function replay(receipt){
  if(receipt?.receiptVersion!=='evidencebridge/1'||!Array.isArray(receipt.inputs)||receipt.inputs.length!==2)throw Error('Unsupported receipt');
  return evaluate(...receipt.inputs);
}
