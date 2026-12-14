// Serve Turnstile in the separate gateway origin, not the BYOK-capable publisher origin.
export const GATEWAY='https://evidencebridge-free-inference.nvhoa1691993.workers.dev';
export const PARENTS={a:'https://evidencebridge-climate-a.pages.dev',b:'https://evidencebridge-climate-b.pages.dev'};
export const frameHeaders={
 'Content-Security-Policy':"default-src 'none'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors "+Object.values(PARENTS).join(' '),
 'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'
};
const script=String.raw`const status=document.querySelector('#status'),widget=document.querySelector('#widget');
const parentOrigin=document.body.dataset.parent;
let busy=false,widgetId;
const retry=document.querySelector("#retry");
function report(message){status.textContent=message;}
function reset(){busy=false;retry.hidden=false;}
retry.addEventListener('click',()=>{retry.hidden=true;report('Verifying...');try{turnstile.reset(widgetId)}catch{report('Reload this verification frame.')}});
async function verified(token){
 if(busy)return;busy=true;report('Verifying...');
 try{
  const r=await fetch('/v1/session',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',redirect:'error',body:JSON.stringify({token,site:document.body.dataset.site})});
  if(!r.ok){report((await r.text()).slice(0,200));reset();return}
  const v=await r.json();
  if(!/^[a-f0-9]{64}$/.test(v.session)||v.expiresIn!==900)throw Error('session');
  parent.postMessage({type:'evidencebridge-chat-session',session:v.session,expiresIn:v.expiresIn},parentOrigin);
  report('Free chat enabled.');
 }catch{report('Verification unavailable. Try again or use Compare.');reset();}
}
function start(){
 if(!window.turnstile){report('Verification unavailable. Compare still works.');return}
 widgetId=turnstile.render(widget,{size:'flexible',sitekey:document.body.dataset.sitekey,action:'evidencebridge_chat',callback:verified,'error-callback':()=>report('Verification unavailable. Retry or use Compare.'),'expired-callback':()=>{report('Verification expired. Try again.');reset();}});
}
if(document.readyState==='complete')start();else window.addEventListener('load',start,{once:true});`;
export function verificationAsset(req,env){
 const u=new URL(req.url);
 if(u.origin!==GATEWAY||req.method!=='GET')return null;
 if(u.pathname==='/verify.js')return new Response(script,{headers:{...frameHeaders,'Content-Type':'application/javascript; charset=utf-8'}});
 if(u.pathname!=='/verify')return null;
 const site=u.searchParams.get('site'),parent=PARENTS[site];
 if(!Object.hasOwn(PARENTS,site)||!parent)return new Response('Unknown publisher.',{status:400,headers:frameHeaders});
 const key=env.TURNSTILE_SITEKEY;
 if(typeof key!=='string'||!/^[a-zA-Z0-9_-]{10,100}$/.test(key)||!env.TURNSTILE_SECRET)return new Response('Free chat verification is not configured. Compare still works.',{status:503,headers:frameHeaders});
 const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Enable free chat</title><body data-site="'+site+'" data-parent="'+parent+'" data-sitekey="'+key+'" style="font:14px system-ui;margin:8px;color:#172638;background:#fff"><p id="status" role="status">Verify to enable a short free chat session.</p><div id="widget"></div><button id="retry" type="button" hidden>Retry verification</button><script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" defer></script><script src="/verify.js" defer></script></body></html>';
 return new Response(html,{headers:{...frameHeaders,'Content-Type':'text/html; charset=utf-8'}});
}
