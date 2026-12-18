const API="https://discord.com/api/v10";
export class Discord{
constructor(token,notify=()=>{}){this.token=token;this.notify=notify;this.ws=null;this.heartbeat=null;this.sequence=null;this.ready=false;this.guilds=[]}
async request(path,options={}){const response=await fetch(API+path,{...options,headers:{Authorization:"Bot "+this.token,...(options.body?{"Content-Type":"application/json"}:{}),...options.headers}});const body=response.status===204?null:await response.json().catch(()=>null);if(!response.ok)throw Error("Discord API "+response.status+": "+(body?.message||response.statusText));return body}
validate(){return this.request("/users/@me")}
guildChannels(id){return this.request("/guilds/"+encodeURIComponent(id)+"/channels")}
messages(id){return this.request("/channels/"+encodeURIComponent(id)+"/messages?limit=50")}
send(id,payload){return this.request("/channels/"+encodeURIComponent(id)+"/messages",{method:"POST",body:JSON.stringify(payload)})}
dms(){return this.request("/users/@me/channels")}
connect(){this.ws=new WebSocket("wss://gateway.discord.gg/?v=10&encoding=json");this.ws.onmessage=e=>this.packet(JSON.parse(e.data));this.ws.onerror=()=>this.notify({type:"error",message:"Discord Gateway connection error."});this.ws.onclose=()=>{clearInterval(this.heartbeat);this.ready=false;this.notify({type:"closed"})}}
packet(p){if(p.s!==null&&p.s!==undefined)this.sequence=p.s;if(p.op===10){clearInterval(this.heartbeat);this.heartbeat=setInterval(()=>{if(this.ws?.readyState===1)this.ws.send(JSON.stringify({op:1,d:this.sequence}))},p.d.heartbeat_interval);this.ws.send(JSON.stringify({op:2,d:{token:this.token,intents:1|512|4096|32768,properties:{os:"browser",browser:"BentleyDiscordClient",device:"BentleyDiscordClient"}}}))}else if(p.op===0){if(p.t==="READY"){this.ready=true;this.guilds=p.d.guilds||[];this.notify({type:"ready",guilds:this.guilds})}if(p.t==="GUILD_CREATE"){this.guilds.push(p.d);this.notify({type:"guilds",guilds:this.guilds})}if(p.t==="MESSAGE_CREATE")this.notify({type:"message",message:p.d})}else if(p.op===1)this.ws.send(JSON.stringify({op:1,d:this.sequence}));else if(p.op===7||p.op===9)this.ws.close()}
presence(status,type,name){if(!this.ready||this.ws?.readyState!==1)throw Error("Gateway is not connected yet.");this.ws.send(JSON.stringify({op:3,d:{since:null,activities:name?[{name,type:Number(type)}]:[],status,afk:false}}))}
disconnect(){clearInterval(this.heartbeat);this.ws?.close(1000,"Client switched bot");this.ws=null;this.ready=false}
}
export function avatar(user,size=96){return user?.avatar?"https://cdn.discordapp.com/avatars/"+user.id+"/"+user.avatar+"."+(user.avatar.startsWith("a_")?"gif":"png")+"?size="+size:null}
export function time(value){return value?new Date(value).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):""}