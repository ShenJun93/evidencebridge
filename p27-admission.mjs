// P27 admission gate, independent of the model. Session credentials are ephemeral and
// only stored as hashes in the existing project-wide SQLite Durable Object.
export const SESSION_HEADER='X-EvidenceBridge-Session';
export const SESSION_TTL=15*60*1000, SESSION_CALLS=8, MAX_SESSIONS_PER_IP=4;
const enc=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
export async function digest(value){return hex(await crypto.subtle.digest('SHA-256',enc.encode(value)))}
export const randomSession=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
export const validHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export async function verifyChallenge(token,origin,ip,secret,fetcher=fetch){
 if(typeof token!=='string'||token.length<1||token.length>2048||!secret)return false;
 try{
  const r=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret,response:token,remoteip:ip}),signal:AbortSignal.timeout(8000)
  });
  if(!r.ok)return false;
  const v=await r.json();
  return v.success===true&&v.hostname===new URL(origin).hostname&&v.action==='evidencebridge_chat';
 }catch{return false}
}
function schema(sql){
 sql.exec('CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, day TEXT NOT NULL, client TEXT NOT NULL, origin TEXT NOT NULL, expires INTEGER NOT NULL, n INTEGER NOT NULL)');
 sql.exec('CREATE TABLE IF NOT EXISTS challenges (hash TEXT PRIMARY KEY, day TEXT NOT NULL)');
 sql.exec('CREATE TABLE IF NOT EXISTS issued (day TEXT NOT NULL, client TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(day,client))');
}
function cleanup(sql,day,now){
 sql.exec('DELETE FROM sessions WHERE day <> ? OR expires <= ?',day,now);
 sql.exec('DELETE FROM challenges WHERE day <> ?',day);
 sql.exec('DELETE FROM issued WHERE day <> ?',day);
}
export function issueSession(storage,{day,client,origin,hash,challenge,now}){
 if(!validHash(client)||!validHash(hash)||!validHash(challenge))return false;
 return storage.transactionSync(()=>{
  const sql=storage.sql;schema(sql);cleanup(sql,day,now);
  if(sql.exec('SELECT hash FROM challenges WHERE hash=?',challenge).toArray().length)return false;
  const count=k=>sql.exec('SELECT n FROM issued WHERE day=? AND client=?',day,k).toArray()[0]?.n??0;
  if(count(client)>=MAX_SESSIONS_PER_IP||count('global')>=60)return false;
  sql.exec('INSERT INTO challenges(hash,day) VALUES(?,?)',challenge,day);
  sql.exec('INSERT INTO sessions(hash,day,client,origin,expires,n) VALUES(?,?,?,?,?,0)',hash,day,client,origin,now+SESSION_TTL);
  for(const k of ['global',client])sql.exec('INSERT INTO issued(day,client,n) VALUES(?,?,1) ON CONFLICT(day,client) DO UPDATE SET n=n+1',day,k);
  return true;
 });
}
export function admitSession(storage,{day,client,origin,hash,now},daily,perClient){
 if(!validHash(client)||!validHash(hash))return 403;
 return storage.transactionSync(()=>{
  const sql=storage.sql;schema(sql);cleanup(sql,day,now);
  const s=sql.exec('SELECT * FROM sessions WHERE hash=?',hash).toArray()[0];
  if(!s||s.client!==client||s.origin!==origin||s.expires<=now)return 403;
  if(s.n>=SESSION_CALLS)return 429;
  // Preserve P21's existing global/day and client/day counters (no migration reset).
  sql.exec('CREATE TABLE IF NOT EXISTS counters (day TEXT NOT NULL, client TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(day,client))');
  sql.exec('DELETE FROM counters WHERE day <> ?',day);
  const count=k=>sql.exec('SELECT n FROM counters WHERE day=? AND client=?',day,k).toArray()[0]?.n??0;
  if(count('global')>=daily||count(client)>=perClient)return 429;
  for(const k of ['global',client])sql.exec('INSERT INTO counters(day,client,n) VALUES(?,?,1) ON CONFLICT(day,client) DO UPDATE SET n=n+1',day,k);
  sql.exec('UPDATE sessions SET n=n+1 WHERE hash=?',hash);
  return 204;
 });
}
