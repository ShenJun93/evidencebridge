// Attributed 2024 annual-report facts, manually transcribed. Neither agency runs these demo sites.
const common={indicator:'global_surface_temperature_anomaly',geography:'global land and ocean',period:'2024',unit:'degC anomaly',revision:'2024 annual report snapshot',synthetic:false,recordKind:'published_report_snapshot',independence:'not established; analyses can share observational inputs'};
function record(publisher,source,method,baseline,value,aligned,approximate){
 const r={...common,publisher,source,method,baseline,value};
 const attrs=Object.fromEntries(['indicator','geography','period','unit','method','revision'].map(k=>[k,r[k]]));
 return Object.freeze({...r,references:Object.freeze([Object.freeze({...attrs,source,baseline:'1850-1900',value:aligned,kind:'published_estimate',approximate})])});
}
export const climateRecords=Object.freeze({
 a:record('NASA GISTEMP','https://www.nasa.gov/news-release/temperatures-rising-nasa-confirms-2024-warmest-year-on-record/','NASA GISTEMP analysis','1951-1980',1.28,1.47,true),
 b:record('NOAA NCEI','https://www.noaa.gov/news/2024-was-worlds-warmest-year-on-record','NOAA global temperature analysis','1901-2000',1.29,1.46,false)
});
