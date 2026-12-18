const ORIGIN = "https://bentleyplayz59-creator.github.io";
const DISCORD_API = "https://discord.com/api/v10";
const MAX_BODY_BYTES = 100_000;
const SESSION_TTL = 8 * 60 * 60;

function cors(origin) {
  const h = new Headers({
    "Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",
    "X-Content-Type-Options":"nosniff","Vary":"Origin",
    "Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Methods":"GET, POST, OPTIONS",
    "Access-Control-Allow-Headers":"Content-Type, Authorization, X-Bot-ID",
    "Access-Control-Max-Age":"600"
  });
  return h;
}
function json(data,status=200,origin=ORIGIN){return new Response(JSON.stringify(data),{status,headers:cors(origin)});}
function b64(bytes){return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
function unb64(s){s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
async function hmac(secret,value){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return b64(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(value)));}
async function signed(payload,secret){const body=b64(new TextEncoder().encode(JSON.stringify(payload)));return body+"."+await hmac(secret,body);}
async function verify(value,secret){if(!value||!secret)return null;const p=value.split(".");if(p.length!==2)return null;const expected=await hmac(secret,p[0]);if(!constantEqual(expected,p[1]))return null;try{return JSON.parse(new TextDecoder().decode(unb64(p[0])))}catch{return null;}}
function constantEqual(a,b){if(typeof a!=="string"||typeof b!=="string")return false;let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0;}
let botIdentityCache=new Map();
function appConfig(env){
  const raw=env.APP_CONFIG;
  if(typeof raw!=="string"||!raw.trim())return null;
  const lines=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const passwordLine=lines.find(x=>x.startsWith("password="));
  if(!passwordLine||passwordLine.length<11)return null;
  const password=passwordLine.slice(9);
  const bots=[];
  for(const line of lines){
    if(line.startsWith("#")||line.startsWith("password="))continue;
    const first=line.indexOf("|");
    if(first<1)continue;
    const second=line.indexOf("|",first+1);
    let id=null,name="",token="";
    if(second<0){name=line.slice(0,first).trim();token=line.slice(first+1).trim();}
    else{id=line.slice(0,first).trim();name=line.slice(first+1,second).trim();token=line.slice(second+1).trim();}
    if(name&&token.length>=20&&(!id||/^\d{17,20}$/.test(id)))bots.push({id,name,token});
  }
  return {password,bots};
}
async function identifyBot(bot){
  if(bot.id)return bot;
  const cached=botIdentityCache.get(bot.token);
  if(cached&&cached.expires>Date.now())return {...bot,id:cached.id,discordName:cached.discordName,avatar:cached.avatar};
  const response=await fetch(DISCORD_API+"/users/@me",{headers:{Authorization:"Bot "+bot.token},signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error("Discord rejected the token labelled "+bot.name+" (HTTP "+response.status+").");
  const user=await response.json();
  if(!/^\d{17,20}$/.test(user.id||""))throw new Error("Discord did not return a valid bot ID for "+bot.name+".");
  botIdentityCache.set(bot.token,{id:user.id,discordName:user.username,avatar:user.avatar||null,expires:Date.now()+10*60*1000});
  return {...bot,id:user.id,discordName:user.username,avatar:user.avatar||null};
}
async function configuredBots(env){
  const config=appConfig(env);
  if(!config)return null;
  const results=await Promise.all(config.bots.map(async bot=>{try{return await identifyBot(bot)}catch(error){return {...bot,identityError:error.message}}}));
  return results;
}
async function botFor(env,id){
  const bots=await configuredBots(env);
  return bots?.find(x=>x.id===id&&!x.identityError)||null;
}
async function session(request,env){const token=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");const data=await verify(token,env.SESSION_SECRET);return data&&data.exp>Date.now()/1000?data:null;}
function allowedRoute(method,p){return(method==="GET"&&[ "/users/@me","/users/@me/channels"].includes(p))||(method==="GET"&&/^\/guilds\/\d{17,20}$/.test(p))||(method==="GET"&&/^\/guilds\/\d{17,20}\/channels$/.test(p))||(method==="GET"&&/^\/channels\/\d{17,20}\/messages$/.test(p))||(method==="POST"&&/^\/channels\/\d{17,20}\/messages$/.test(p))||(method==="POST"&&/^\/channels\/\d{17,20}\/threads$/.test(p))||(method==="POST"&&/^\/webhooks\/\d{17,20}\/[A-Za-z0-9._-]+$/.test(p))||(method==="POST"&&p==="/users/@me/channels");}
async function discordFetch(request,env,url,bot){
  const method=request.method,raw=method==="POST"?await request.text():undefined;
  if(raw!==undefined&&(raw.length>MAX_BODY_BYTES||Number(request.headers.get("Content-Length")||0)>MAX_BODY_BYTES))return json({error:"Request body is too large."},413);
  let body;if(raw!==undefined){try{body=JSON.stringify(JSON.parse(raw));}catch{return json({error:"Request body must be valid JSON."},400);}}
  try{
    const upstream=await fetch(DISCORD_API+url.pathname.slice("/discord".length)+url.search,{method,headers:{"Authorization":"Bot "+bot.token,...(body===undefined?{}:{"Content-Type":"application/json"})},...(body===undefined?{}:{body}),signal:AbortSignal.timeout(20000)});
    const headers=new Headers({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Access-Control-Allow-Origin":ORIGIN,"Vary":"Origin"});
    const ct=upstream.headers.get("Content-Type");if(ct)headers.set("Content-Type",ct);
    for(const n of ["Retry-After","X-RateLimit-Limit","X-RateLimit-Remaining","X-RateLimit-Reset-After","X-RateLimit-Bucket","X-RateLimit-Global"]){const v=upstream.headers.get(n);if(v)headers.set(n,v);}
    return new Response(upstream.body,{status:upstream.status,headers});
  }catch{return json({error:"The Worker could not reach Discord. Try again shortly."},502);}
}
async function gateway(request,env,url){
  if(request.headers.get("Upgrade")!=="websocket")return json({error:"WebSocket upgrade required."},426);
  const ticket=await verify(url.searchParams.get("ticket"),env.SESSION_SECRET);
  if(!ticket||ticket.exp<Date.now()/1000||ticket.kind!=="gateway")return json({error:"Gateway ticket expired. Reconnect."},401);
  const bot=await botFor(env,ticket.bot);if(!bot)return json({error:"Bot is not listed in APP_CONFIG."},404);
  try{
    const upstream=await fetch("https://gateway.discord.gg/?v=10&encoding=json",{headers:{Upgrade:"websocket"}});
    const remote=upstream.webSocket;if(!remote)return json({error:"Discord Gateway did not accept the WebSocket."},502);
    remote.accept({allowHalfOpen:true});
    remote.binaryType="arraybuffer";
    const pair=new WebSocketPair(),client=pair[0],server=pair[1];
    server.accept({allowHalfOpen:true});
    server.binaryType="arraybuffer";
    const safeClose=(socket,event)=>{
      let code=event.code||1011;
      if([1005,1006,1015].includes(code))code=1011;
      const reason=typeof event.reason==="string"?event.reason.slice(0,100):"";
      try{socket.close(code,reason)}catch{try{socket.close(1011,"Gateway connection ended")}catch{}}
    };
    const relay=(from,to,replaceIdentify=false)=>{
      from.addEventListener("message",event=>{
        let data=event.data;
        if(replaceIdentify&&typeof data==="string"){
          try{const packet=JSON.parse(data);if(packet?.op===2&&packet.d){packet.d.token=bot.token;data=JSON.stringify(packet);}}catch{}
        }
        try{to.send(data)}catch(error){
          console.error("Gateway relay send failed",String(error));
          try{from.close(1011,"Gateway relay failed")}catch{}
          try{to.close(1011,"Gateway relay failed")}catch{}
        }
      });
      from.addEventListener("close",event=>safeClose(to,event));
      from.addEventListener("error",()=>{
        console.error("Gateway WebSocket error");
        try{to.close(1011,"Gateway socket error")}catch{}
      });
    };
    relay(server,remote,true);
    relay(remote,server,false);
    const headers=new Headers();
    const protocol=upstream.headers.get("Sec-WebSocket-Protocol");
    if(protocol)headers.set("Sec-WebSocket-Protocol",protocol);
    return new Response(null,{status:101,webSocket:client,headers});
  }catch{return json({error:"Could not connect to Discord Gateway."},502);}
}
export default {async fetch(request,env){
  const origin=request.headers.get("Origin")||"",url=new URL(request.url);
  if(origin&&origin!==ORIGIN)return json({error:"Origin not allowed."},403,origin);
  if(request.method==="OPTIONS")return origin===ORIGIN?new Response(null,{status:204,headers:cors(origin)}):json({error:"Origin not allowed."},403,origin);
  if(request.method==="GET"&&url.pathname==="/health")return json({ok:true,service:"Bentley Discord REST Worker"});
  if(origin!==ORIGIN)return json({error:"Requests must come from the official client website."},403,origin);
  if(request.method==="GET"&&url.pathname==="/auth/status")return json({configured:!!(appConfig(env)?.password&&env.SESSION_SECRET)});
  if(request.method==="POST"&&url.pathname==="/auth/login"){
    const config=appConfig(env);if(!config?.password||!env.SESSION_SECRET)return json({error:"APP_CONFIG and SESSION_SECRET are not configured."},503);
    let body;try{body=await request.json()}catch{return json({error:"Invalid login request."},400);}
    if(typeof body.password!=="string"||!constantEqual(body.password,config.password))return json({error:"Incorrect password."},401);
    const token=await signed({exp:Math.floor(Date.now()/1000)+SESSION_TTL,nonce:crypto.randomUUID()},env.SESSION_SECRET);
    return json({ok:true,session:token,expiresIn:SESSION_TTL});
  }
  if(request.method==="POST"&&url.pathname==="/auth/logout")return json({ok:true});
  // Browser WebSocket handshakes cannot attach the Authorization header.
  // The signed, short-lived Gateway ticket is the authorization for this route.
  if(url.pathname==="/gateway")return gateway(request,env,url);
  const auth=await session(request,env);if(!auth)return json({error:"Your session expired. Sign in again."},401);
  if(request.method==="GET"&&url.pathname==="/bots"){
    const config=appConfig(env);if(!config)return json({error:"APP_CONFIG is missing or invalid."},503);
    const bots=await configuredBots(env);
    return json({bots:(bots||[]).filter(x=>x.id&&!x.identityError).map(x=>({id:x.id,name:x.name,avatar:x.avatar||null})) , invalid:(bots||[]).filter(x=>x.identityError).map(x=>({name:x.name,error:x.identityError}))});
  }
  if(request.method==="POST"&&url.pathname==="/gateway-ticket"){
    const id=request.headers.get("X-Bot-ID")||"";if(!await botFor(env,id))return json({error:"Bot is not listed in APP_CONFIG."},404);
    const ticket=await signed({kind:"gateway",bot:id,exp:Math.floor(Date.now()/1000)+60},env.SESSION_SECRET);
    return json({ticket});
  }
  if(url.pathname.startsWith("/discord/")){
    if(!allowedRoute(request.method,url.pathname.slice("/discord".length)))return json({error:"This Discord API route is not enabled."},404);
    const bot=await botFor(env,request.headers.get("X-Bot-ID")||"");if(!bot)return json({error:"Bot is not listed in APP_CONFIG."},404);
    return discordFetch(request,env,url,bot);
  }
  return json({error:"Not found."},404);
}};