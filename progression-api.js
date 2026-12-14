'use strict';

const {createHash,randomBytes,scrypt,timingSafeEqual}=require('node:crypto');
const {promisify}=require('node:util');
const {createStore}=require('./progression-store');
const Identity=require('./identity-catalog');
const R=require('./progression-rules');

const derive=promisify(scrypt);
const algorithm={N:131072,r:8,p:1,maxmem:192*1024*1024};
const sessionLife=7*24*60*60*1000;
const digest=token=>createHash('sha256').update(token).digest('hex');
const username=value=>typeof value==='string'&&/^[a-zA-Z0-9_]{3,20}$/.test(value)?value.toLowerCase():null;
const email=value=>{
 if(typeof value!=='string')return null;
 const clean=value.trim().toLowerCase();
 return clean.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(clean)?clean:null;
};
const password=value=>typeof value==='string'&&Buffer.byteLength(value)<=128&&Array.from(value).length>=12;
function displayName(input){
 if(typeof input!=='string'||input.length>64)return null;
 const name=input.normalize('NFC').trim().replace(/ +/g,' ');
 return /^[\p{L}\p{M}\p{N} ._-]{2,22}$/u.test(name)&&/[\p{L}\p{N}]/u.test(name)?name:null;
}

function reply(res,status,body,extra={}){
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra});
 res.end(JSON.stringify(body));
}
function readJSON(req){
 if(String(req.headers['content-type']||'').split(';')[0].trim()!=='application/json'){
  req.resume();return Promise.resolve(null);
 }
 return new Promise(resolve=>{
  const data=[];let amount=0;
  req.on('data',part=>{
   amount+=part.length;
   if(amount>4096){data.length=0;resolve(null);return;}
   data.push(part);
  });
  req.on('end',()=>{
   try{const body=JSON.parse(Buffer.concat(data));resolve(body&&typeof body==='object'&&!Array.isArray(body)?body:null);}
   catch{resolve(null);}
  });
  req.on('error',()=>resolve(null));
  req.on('aborted',()=>resolve(null));
 });
}
function createProgression({file,production=false,origin,development=!production,competitive=false,cleanAppearance,catalog}){
 if(production&&(!origin||new URL(origin).protocol!=='https:'||file===':memory:'))throw Error('Production progression requires an HTTPS origin and a persistent database path');
 const configuredOrigin=origin?new URL(origin).origin:null;
 const cookieName=production?'__Host-ember_session':'ember_session';
 const choices={skin:catalog.skins,back:['signature','none',...Identity.backs.map(b=>b.id)],trail:catalog.trails,dance:catalog.dances};
 const store=createStore({file,development,choices,cleanAppearance,competitive});
 const authLimits=new Map();
 const dummySalt=randomBytes(16),dummyHash=randomBytes(64);
 let activeHashes=0;
 function allowedOrigin(req){
  if(!req.headers.origin||!req.headers.host)return false;
  if(production&&req.headers.origin!==configuredOrigin)return false;
  return req.headers.origin===(configuredOrigin||(req.socket.encrypted?'https://':'http://')+req.headers.host);
 }
 function sessionKey(req){
  const token=String(req.headers.cookie||'').split(';').map(pair=>pair.trim())
   .find(pair=>pair.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  return /^[0-9a-f]{64}$/.test(token||'')?digest(token):null;
 }
 function authorize(req){
  const key=sessionKey(req);
  return key?store.session(key):null;
 }
 function cookie(token,maxAge){
  return cookieName+'='+token+'; Max-Age='+maxAge+'; Path=/; HttpOnly; SameSite=Strict'+(production?'; Secure':'');
 }
 function newSession(req,res,id,status){
  const old=sessionKey(req);
  if(old)store.deleteSession(old);
  const token=randomBytes(32).toString('hex');
  store.saveSession(digest(token),id,Date.now()+sessionLife);
  reply(res,status,{profile:store.profile(id)},{'Set-Cookie':cookie(token,sessionLife/1000)});
 }
 async function auth(req,res,method,body){
  const register=method==='register';
  const identifier=register?username(body.username):username(body.login)||email(body.login);
  const mail=register?email(body.email):null,secret=body.password;
  if(!identifier||!password(secret)||register&&(!mail||body.confirm!==secret)){
   reply(res,register?400:401,{error:register?'registration':'credentials'});return;
  }
  const now=Date.now();
  for(const [key,bucket] of authLimits)if(bucket.until<=now)authLimits.delete(key);
  const ip=req.socket.remoteAddress||'local';
  const key=(register?'register:':'login:')+ip+'|'+identifier;
  const ipKey='ip:'+ip;
  const ipBucket=authLimits.get(ipKey)||{used:0,until:now+15*60_000};
  const accountBucket=authLimits.get(key)||{used:0,until:now+15*60_000};
  if(ipBucket.used>=36||accountBucket.used>=8||activeHashes>=2||authLimits.size>=8192){
   reply(res,429,{error:'rate'},{'Retry-After':String(activeHashes>=2?2:900)});return;
  }
  ipBucket.used++;accountBucket.used++;
  authLimits.set(ipKey,ipBucket);authLimits.set(key,accountBucket);
  activeHashes++;
  try{
   if(register){
    const salt=randomBytes(16);
    const hash=await derive(secret,salt,64,algorithm);
    const id=store.createAccount(identifier,mail,'scrypt-v1$'+salt.toString('hex')+'$'+hash.toString('hex'));
    if(!id){reply(res,409,{error:'unavailable'});return;}
    newSession(req,res,id,201);
   }else{
    const row=store.credentials(identifier),encoded=row?.password_hash.split('$');
    const hash=await derive(secret,encoded?Buffer.from(encoded[1],'hex'):dummySalt,64,algorithm);
    const expected=encoded?Buffer.from(encoded[2],'hex'):dummyHash;
    if(!row||!timingSafeEqual(hash,expected)){reply(res,401,{error:'credentials'});return;}
    authLimits.delete(key);
    newSession(req,res,row.id,200);
   }
  }finally{activeHashes--;}
 }
 async function route(req,res){
  const routeURL=new URL(req.url,'http://local.invalid'),action=routeURL.pathname.slice('/api/progression/'.length);
  if(req.method==='GET'){
   if(req.headers.origin&&!allowedOrigin(req)){reply(res,403,{error:'origin'});return;}
   const id=authorize(req);
   if(action==='profile'){reply(res,200,{profile:id?store.profile(id):null});return;}
   if(action==='leaderboard'){
    const mode=Number(routeURL.searchParams.get('mode'))||1;
    if(!Object.hasOwn(R.modes,mode)){reply(res,400,{error:'invalid'});return;}
    reply(res,200,store.leaderboard(mode,id));return;
   }
  }else if(req.method==='POST'){
   if(!allowedOrigin(req)){req.resume();reply(res,403,{error:'origin'});return;}
   const body=await readJSON(req);
   if(!body){reply(res,400,{error:'invalid'});return;}
   if(action==='register'||action==='login'){await auth(req,res,action,body);return;}
   const key=sessionKey(req),id=key&&store.session(key);
   if(action==='logout'){
    if(key)store.deleteSession(key);
    reply(res,200,{profile:null},{'Set-Cookie':cookie('',0)});return;
   }
   if(!id){reply(res,401,{error:'session'});return;}
   if(action==='profile'){
    const name=displayName(body.name);
    if(!name||!store.editProfile(id,{name,title:body.title??null,emblem:body.emblem??null})){
     reply(res,400,{error:'profile'});return;
    }
    reply(res,200,{profile:store.profile(id)});return;
   }
   if(action==='equipment'){
    if(!Object.keys(body).length||Object.keys(body).some(key=>!Object.hasOwn(R.appearance,key)||typeof body[key]!=='string')||
       Object.hasOwn(body,'body')&&!['m','f'].includes(body.body)){
     reply(res,400,{error:'invalid'});return;
    }
    const appearance=store.equip(id,body);
    if(!appearance){reply(res,403,{error:'equipment'});return;}
    reply(res,200,{appearance});return;
   }
  }
  reply(res,404,{error:'invalid'});
 }
 return {store,production,competitive,development,
  onUpgrade:req=>allowedOrigin(req)?authorize(req):null,
  handle(req,res){void route(req,res).catch(()=>{
   if(!res.headersSent)reply(res,500,{error:'server'});
   else res.end();
  });}
 };
}

module.exports={createProgression};

