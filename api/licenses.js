const crypto = require('node:crypto');
const hash = v => crypto.createHash('sha256').update(v).digest('hex');
const equal = (a,b) => crypto.timingSafeEqual(Buffer.from(hash(a),'hex'),Buffer.from(hash(b),'hex'));
const keyPattern = /^SPECTRE(?:-[A-F0-9]{4}){8}$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const cookieName = '__Host-license_admin';
function sessionSign(s) {return crypto.createHmac('sha256',process.env.ADMIN_SESSION_SECRET).update(s).digest('hex');}
function newSession(){const s=String(Date.now()+3600000)+'.'+crypto.randomBytes(24).toString('hex');return s+'.'+sessionSign(s);}
function sessionOK(req){const c=(req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='));if(!c)return false;const [expiry,nonce,sig,...rest]=c.slice(cookieName.length+1).split('.');return !rest.length&&/^\d{13}$/.test(expiry||'')&&/^[a-f0-9]{48}$/.test(nonce||'')&&/^[a-f0-9]{64}$/.test(sig||'')&&Number(expiry)>Date.now()&&equal(sig,sessionSign(expiry+'.'+nonce));}
function setCookie(res,value,maxAge){res.setHeader('Set-Cookie',`${cookieName}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`);}
async function rpc(name,args){const key=process.env.SUPABASE_SERVICE_ROLE_KEY;const res=await fetch(process.env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/'+name,{method:'POST',headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+key},body:JSON.stringify(args),signal:AbortSignal.timeout(5000)});if(!res.ok)throw Error('Database response '+res.status);return res.json();}
function call(action,fields={}){return rpc('software_license_action',{p_action:action,...fields});}
module.exports = async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const reply=(status,obj)=>res.status(status).json(obj);
 if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(405,{ok:false,error:'Metodo non consentito.'});}
 try{
  console.log('CONFIG CHECK', {
   supabaseUrl: Boolean(process.env.SUPABASE_URL),
   supabaseKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
   adminPassword: (process.env.ADMIN_PASSWORD || '').length >= 16,
   sessionSecret: (process.env.ADMIN_SESSION_SECRET || '').length >= 32
  });
  if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.ADMIN_PASSWORD||process.env.ADMIN_PASSWORD.length<16||!process.env.ADMIN_SESSION_SECRET||process.env.ADMIN_SESSION_SECRET.length<32)return reply(503,{ok:false,error:'Servizio licenze non configurato.'});
  let body=req.body;if(typeof body==='string'){if(body.length>8192)return reply(413,{ok:false,error:'Richiesta troppo grande.'});try{body=JSON.parse(body);}catch{return reply(400,{ok:false,error:'JSON non valido.'});}}
  if(!body||typeof body!=='object'||Array.isArray(body)||JSON.stringify(body).length>8192)return reply(400,{ok:false,error:'Richiesta non valida.'});
  const a=body.action;if(typeof a!=='string')return reply(400,{ok:false,error:'Operazione non valida.'});
  const admin=a.startsWith('admin_');
  const ip=String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
  const limited=async(group,max,seconds)=>rpc('software_license_limit',{p_bucket:hash(group+':'+ip),p_max:max,p_seconds:seconds});
  let result;
  if(admin){
   const origin=req.headers.origin, expected=process.env.ADMIN_ORIGIN||'https://'+req.headers.host;
   if(origin!==expected)return reply(403,{ok:false,error:'Origine non consentita.'});
   if(a==='admin_login'){
    if(!await limited('login',10,300))return reply(429,{ok:false,error:'Troppi tentativi. Riprova tra qualche minuto.'});
    if(typeof body.password!=='string'||body.password.length>512||!equal(body.password,process.env.ADMIN_PASSWORD))return reply(401,{ok:false,error:'Password non corretta.'});
    setCookie(res,newSession(),3600);return reply(200,{ok:true});
   }
   if(a==='admin_logout'){setCookie(res,'',0);return reply(200,{ok:true});}
   if(!sessionOK(req))return reply(401,{ok:false,error:'Accedi come amministratore.'});
   if(!await limited('admin',300,300))return reply(429,{ok:false,error:'Troppe richieste.'});
   if(a==='admin_list')result=await call(a);
   else if(a==='admin_create'){
    if(!Number.isInteger(body.plan)||body.plan<0||body.plan>5)return reply(400,{ok:false,error:'Piano non valido.'});
    const key='SPECTRE-'+crypto.randomBytes(16).toString('hex').toUpperCase().match(/.{4}/g).join('-');
    result=await call(a,{p_key:hash(key),p_suffix:key.slice(-4),p_plan:body.plan});if(result.ok)result.key=key;
   }else if(a==='admin_revoke'||a==='admin_extend'){
    if(typeof body.id!=='string'||!uuid.test(body.id))return reply(400,{ok:false,error:'ID non valido.'});
    if(a==='admin_extend'&&(!Number.isInteger(body.days)||body.days<1||body.days>365))return reply(400,{ok:false,error:'Durata non valida.'});
    result=await call(a,{p_id:body.id,...(a==='admin_extend'?{p_days:body.days}:{})});
   }else return reply(400,{ok:false,error:'Operazione non valida.'});
  }else{
   if(!['snapshot','redeem','activate','revoke'].includes(a))return reply(400,{ok:false,error:'Operazione non valida.'});
   if(typeof body.token!=='string'||! /^[a-f0-9]{64}$/.test(body.token))return reply(401,{ok:false,error:'Account non valido.'});
   if(!await limited('client',1500,300))return reply(429,{ok:false,error:'Troppe richieste.'});
   const fields={p_owner:hash(body.token)};
   if(a==='redeem'){const key=typeof body.key==='string'?body.key.trim().toUpperCase():'';if(!keyPattern.test(key))return reply(400,{ok:false,error:'Formato chiave non valido.'});fields.p_key=hash(key);}
   if(a==='activate'||a==='revoke'){if(typeof body.id!=='string'||!uuid.test(body.id))return reply(400,{ok:false,error:'ID non valido.'});fields.p_id=body.id;}
   result=await call(a,fields);
  }
  return reply(result.ok?200:400,result);
 }catch(err){console.error('License service:',err.name,err.message);return reply(503,{ok:false,error:'Servizio licenze momentaneamente non disponibile.'});}
};
