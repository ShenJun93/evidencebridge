// No provider keys in this module. Session credential stays in this tab's memory.
const gateway='https://evidencebridge-free-inference.nvhoa1691993.workers.dev';
const endpoint=gateway+'/v1/chat/completions';
const site=location.origin==='https://evidencebridge-climate-a.pages.dev'?'a':location.origin==='https://evidencebridge-climate-b.pages.dev'?'b':null;
const enable=document.querySelector('#eb-enable-chat'),slot=document.querySelector('#eb-verification'),status=document.querySelector('#eb-chat-status');
const nativeFetch=window.fetch.bind(window);
let credential='',expires=0,frame=null;
function show(message){status.textContent=message}
function active(){return credential&&Date.now()<expires}
function clear(message){credential='';expires=0;enable.disabled=false;show(message)}
function closeFrame(){frame?.remove();frame=null}
function openFrame(){
 if(!site)return;
 closeFrame();
 frame=document.createElement('iframe');
 frame.title='Verify to enable free chat';
 frame.referrerPolicy='no-referrer';
 frame.src=gateway+'/verify?site='+site;
 frame.setAttribute('sandbox','allow-scripts allow-same-origin');
 slot.append(frame);
 show('Complete the verification below. Compare remains available.');
}
enable.addEventListener('click',openFrame);
window.addEventListener('message',ev=>{
 if(ev.origin!==gateway||!frame||ev.source!==frame.contentWindow||ev.data?.type!=='evidencebridge-chat-session'||!(/^[a-f0-9]{64}$/).test(ev.data.session)||ev.data.expiresIn!==900)return;
 credential=ev.data.session;expires=Date.now()+ev.data.expiresIn*1000-5000;
 closeFrame();enable.disabled=true;show('Free chat enabled for this short session.');
});
window.fetch=async function(input,init){
 let url;
 try{url=new URL(input instanceof Request?input.url:String(input),location.href)}catch{return nativeFetch(input,init)}
 if(url.href!==endpoint)return nativeFetch(input,init);
 const req=new Request(input,init);
 if(req.method!=='POST'||req.headers.has('Authorization'))return new Response('This gateway does not accept provider keys.',{status:400});
 if(!active()){
   clear('Enable free chat first, or use Compare without AI.');
   return new Response('Enable free chat first, or use Compare without AI.',{status:403,headers:{'Content-Type':'text/plain'}});
 }
 const headers=new Headers(req.headers);headers.set('X-EvidenceBridge-Session',credential);
 const result=await nativeFetch(new Request(req,{headers,credentials:'omit',redirect:'error'}));
 if(result.status===403)clear('Session expired. Enable free chat again.');
 if(result.status===429)clear('Free allowance reached. Compare still works; another session may be available.');
 return result;
};
