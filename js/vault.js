const DB="bentley-discord-client",STORE="vault",enc=new TextEncoder(),dec=new TextDecoder(),ITERATIONS=310000;
function openDB(){return new Promise((resolve,reject)=>{let r;try{r=indexedDB.open(DB,1)}catch(e){reject(e);return}r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE)};r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();resolve(db)};r.onerror=()=>reject(r.error||Error("Could not open encrypted vault storage."));r.onblocked=()=>reject(Error("Vault storage is blocked by another open tab. Close other Bentley Client tabs and reload."))})}
function request(mode,fn){return openDB().then(db=>new Promise((resolve,reject)=>{let tx,req,result,settled=false;const fail=e=>{if(settled)return;settled=true;try{db.close()}catch{}reject(e instanceof Error?e:Error(e?.message||"Vault storage transaction failed."))};try{tx=db.transaction(STORE,mode);req=fn(tx.objectStore(STORE));req.onsuccess=()=>{result=req.result};req.onerror=()=>fail(req.error||Error("Vault storage request failed."));tx.oncomplete=()=>{if(settled)return;settled=true;db.close();resolve(result)};tx.onerror=()=>fail(tx.error||req?.error||Error("Vault storage transaction failed."));tx.onabort=()=>fail(tx.error||req?.error||Error("Vault storage transaction was aborted."))}catch(e){fail(e)}}))}
const get=k=>request("readonly",s=>s.get(k)),put=(k,v)=>request("readwrite",s=>s.put(v,k));
async function derive(password,salt){const material=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:ITERATIONS,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function seal(key,text){const iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(text));return{iv:Array.from(iv),data:Array.from(new Uint8Array(data))}}
async function open(key,record){const data=await crypto.subtle.decrypt({name:"AES-GCM",iv:new Uint8Array(record.iv)},key,new Uint8Array(record.data));return dec.decode(data)}
export class Vault{
constructor(){this.key=null}
async exists(){return!!(await get("config"))}
async create(password){if(password.length<10)throw Error("Use at least 10 characters.");const salt=crypto.getRandomValues(new Uint8Array(16)),key=await derive(password,salt),check=await seal(key,"BENTLEY_VAULT_V1");await put("config",{salt:Array.from(salt),check});this.key=key}
async unlock(password){const c=await get("config");if(!c)throw Error("No vault found.");const key=await derive(password,new Uint8Array(c.salt));const check=await open(key,c.check).catch(()=>"");if(check!=="BENTLEY_VAULT_V1")throw Error("Incorrect master password.");this.key=key}
lock(){this.key=null}
requireKey(){if(!this.key)throw Error("Vault is locked.")}
async list(){this.requireKey();return(await get("bots"))||[]}
async save(user,token){this.requireKey();const bots=await this.list(),encrypted=await seal(this.key,token),record={id:user.id,username:user.username,global_name:user.global_name||user.username,avatar:user.avatar||null,encrypted};await put("bots",[...bots.filter(b=>b.id!==user.id),record]);return record}
async token(id){this.requireKey();const bot=(await this.list()).find(b=>b.id===id);if(!bot)throw Error("Saved bot not found.");return open(this.key,bot.encrypted)}
async remove(id){this.requireKey();await put("bots",(await this.list()).filter(b=>b.id!==id))}
}