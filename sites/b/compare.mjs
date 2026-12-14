// Conservative comparison of explicitly identified public dataset records.
const baseDimensions=['indicator','geography','period','unit','method','revision'];
const present=x=>typeof x==='string'&&x.trim().length>0&&x.trim().toLowerCase()!=='unknown';
const validURL=x=>{try{return new URL(x).protocol==='https:'}catch{return false}};
export function compare(a,b){
  const records=[a,b],unknown=[],conflicts=[];
  const dimensions=records.some(r=>r?.indicator==='global_surface_temperature_anomaly'||Object.hasOwn(r??{},'baseline'))?[...baseDimensions,'baseline']:baseDimensions;
  for(const [i,r] of records.entries()){
    for(const k of ['publisher',...dimensions])if(!present(r?.[k]))unknown.push({source:i,field:k});
    if(!validURL(r?.source))unknown.push({source:i,field:'source'});
    if(typeof r?.value!=='number'||!Number.isFinite(r.value))unknown.push({source:i,field:'value'});
  }
  if(present(a?.publisher)&&a.publisher===b?.publisher)unknown.push({field:'distinct_publisher_labels'});
  for(const k of dimensions)if(present(a?.[k])&&present(b?.[k])&&a[k]!==b[k])conflicts.push({field:k,left:a[k],right:b[k]});
  if(!unknown.length&&!conflicts.length&&!Number.isFinite(a.value-b.value))unknown.push({field:'numeric_difference'});
  const status=conflicts.length?'incompatible':unknown.length?'unverified':'comparable';
  return {status,unknown,conflicts,sources:records.map(r=>({publisher:r?.publisher??null,source:r?.source??null,value:Number.isFinite(r?.value)?r.value:null,metadata:Object.fromEntries(dimensions.map(k=>[k,r?.[k]??null]))})),difference:status==='comparable'?a.value-b.value:null,claim:'Direct comparison of declared metadata only; does not establish accuracy or source independence.'};
}
