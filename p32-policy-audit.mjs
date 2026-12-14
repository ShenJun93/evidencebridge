// P32: reproducible policy tests, not independent accuracy evaluation.
import {writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {evaluate,replay} from './reference-evidence.mjs';
const output=process.argv[2]||'P32_POLICY_RESULTS.json';
const cases=JSON.parse(readFileSync(new URL('./P32_POLICY_CASES.json',import.meta.url),'utf8'));
const dims=['indicator','geography','period','unit','method','revision'];
const records=[
 {indicator:'rainfall_total',geography:'test catchment',period:'2025-01',unit:'mm',method:'station sum',revision:'v1'},
 {indicator:'price_index_change',geography:'test economy',period:'2024-12',unit:'percent change',method:'year-over-year',revision:'v1'},
 {indicator:'population',geography:'test area',period:'2020-04-01',unit:'persons',method:'resident count',revision:'v1'},
 {indicator:'global_surface_temperature_anomaly',geography:'global land and ocean',period:'2024',unit:'degC anomaly',method:'test analysis',revision:'v1',baseline:'1901-2000'}
];
const variants=[];
for(const [i,record] of records.entries()){
 const a={...record,publisher:'Fixture A',source:'https://a.example/record',value:17,synthetic:true};
 const b={...record,publisher:'Fixture B',source:'https://b.example/record',value:11,synthetic:true};
 const fields=i===3?[...dims,'baseline']:dims;
 const add=(name,b,expected,diff=null)=>variants.push({id:i+'-'+name,a,b,expected,difference:diff,kind:'synthetic'});
 add('same-definition',b,'comparable',6);
 add('equal-value',{...b,value:17},'comparable',0);
 add('negative-difference',{...b,value:20},'comparable',-3);
 for(const field of fields){
  add('conflict-'+field,{...b,[field]:'other '+field},'incompatible');
  for(const [name,value] of [['missing',undefined],['null',null],['empty',''],['unknown','unknown']]){
   const v={...b};if(value===undefined)delete v[field];else v[field]=value;
   add(name+'-'+field,v,'unverified');
  }
 }
 add('same-publisher',{...b,publisher:a.publisher},'unverified');
 add('source-not-https',{...b,source:'http://b.example/record'},'unverified');
 add('missing-source',{...b,source:null},'unverified');
 add('invalid-number',{...b,value:'11'},'unverified');
 add('missing-number',{...b,value:null},'unverified');
 add('missing-publisher',{...b,publisher:''},'unverified');
 add('conflict-plus-missing',{...b,method:'other',revision:null},'incompatible');
}
const fixtures=[...cases.cases.map(c=>({...c,difference:null,kind:'attributed'})),...variants];
let checks=0;
const results=[];
for(const c of fixtures){
 const a=structuredClone(c.a),b=structuredClone(c.b);
 const before=JSON.stringify([a,b]);
 const f=evaluate(a,b),r=evaluate(b,a);
 assert.equal(f.status,c.expected,c.id);
 assert.equal(r.status,c.expected,c.id+' reverse');checks+=2;
 assert.ok(f.difference===c.difference,c.id+' forward difference');
 assert.ok(r.difference===(c.difference===null?null:-c.difference),c.id+' reverse difference');checks+=2;
 assert.equal(JSON.stringify([a,b]),before,c.id+' mutates input');checks++;
 assert.deepEqual(replay(JSON.parse(JSON.stringify(f))),JSON.parse(JSON.stringify(f)),c.id+' replay');checks++;
 assert.deepEqual(replay(JSON.parse(JSON.stringify(r))),JSON.parse(JSON.stringify(r)),c.id+' reverse replay');checks++;
 assert.equal(f.alignment.difference,null);assert.equal(r.alignment.difference,null);checks+=2;
 results.push({id:c.id,kind:c.kind,expected:c.expected,actual:f.status,reverse:r.status,difference:f.difference,pass:true});
}
const count=kind=>results.filter(r=>r.kind===kind).length;
const report={pass:true,scope:'Curated source snapshots and generated single-field mutations; not blind/independently adjudicated or LLM accuracy.',fixtureCount:results.length,attributedCases:count('attributed'),syntheticCases:count('synthetic'),assertions:checks,results};
writeFileSync(output,JSON.stringify(report,null,2),{flag:'wx'});
console.log(JSON.stringify({...report,results:undefined,sha256:createHash('sha256').update(readFileSync(output)).digest('hex')}));
