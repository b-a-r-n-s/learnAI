import { Pool } from 'pg';
import { createRemoteJWKSet, jwtVerify } from 'jose';
const keys=['ai-learning-prototype-v1','learnai-progress-v04','learnai-analytics-v05','learnai-last-lesson'];
const maxBytes=2400000;
let pool,jwks,issuer;
const err=(res,status,message)=>res.status(status).json({error:message});
function checkedSnapshot(data){
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>!keys.includes(k)))return null;
 const out={};
 for(const k of keys){if(!Object.hasOwn(data,k))continue;const value=data[k];if(typeof value!=='string')return null;
 if(k==='learnai-last-lesson'){if(!/^(0|[1-9][0-9]?)$|^10[01]$/.test(value))return null}
 else {let x;try{x=JSON.parse(value)}catch{return null}if(!x||typeof x!=='object'||Array.isArray(x))return null}
 out[k]=value;
 }
 return Buffer.byteLength(JSON.stringify(out),'utf8')<=maxBytes?out:null;
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store, private');res.setHeader('X-Content-Type-Options','nosniff');
 if(!['GET','PUT'].includes(req.method)){res.setHeader('Allow','GET, PUT');return err(res,405,'Method not allowed')}
 if(!process.env.DATABASE_URL||!process.env.NEON_AUTH_BASE_URL||!process.env.NEON_AUTH_JWKS_URL)return err(res,503,'Cloud workspace not configured');
 const authorization=req.headers.authorization;
 if(typeof authorization!=='string'||!/^Bearer [A-Za-z0-9._-]{1,12000}$/.test(authorization))return err(res,401,'Sign in required');
 let sub;
 try{
  issuer ||= new URL(process.env.NEON_AUTH_BASE_URL).origin;
  jwks ||= createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL));
  const {payload}=await jwtVerify(authorization.slice(7),jwks,{issuer,requiredClaims:['sub','exp','iat']});
  sub=payload.sub;
  if(typeof sub!=='string'||!sub||sub.length>256)return err(res,401,'Invalid identity');
 }catch{return err(res,401,'Session expired or invalid')}
 let input;
 if(req.method==='PUT'){
  if(!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))return err(res,415,'JSON required');
  if(Number(req.headers['content-length'])>maxBytes+1000)return err(res,413,'Workspace too large');
  try{input=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return err(res,400,'Invalid JSON')}
  if(!input||typeof input!=='object'||Array.isArray(input)||!Number.isSafeInteger(input.revision)||input.revision<0)return err(res,400,'Invalid revision');
  input={revision:input.revision,snapshot:checkedSnapshot(input.snapshot)};
  if(!input.snapshot)return err(res,400,'Invalid or oversized workspace');
 }
 let client;
 try{
  pool ||= new Pool({connectionString:process.env.DATABASE_URL,max:2,connectionTimeoutMillis:15000,idleTimeoutMillis:10000});
  client=await pool.connect();
  await client.query('BEGIN');
  await client.query("SELECT set_config('learnai.auth_issuer',$1,true),set_config('learnai.auth_subject',$2,true)",[issuer,sub]);
  const where=' WHERE auth_issuer=$1 AND auth_subject=$2';
  if(req.method==='GET'){
   const q=await client.query('SELECT revision,snapshot,updated_at FROM learnai.cloud_workspaces'+where,[issuer,sub]);await client.query('COMMIT');
   return res.status(200).json(q.rows.length?{exists:true,revision:Number(q.rows[0].revision),snapshot:q.rows[0].snapshot,updatedAt:q.rows[0].updated_at}:{exists:false,revision:0,snapshot:{}});
  }
  let q;
  if(input.revision===0){
   q=await client.query('INSERT INTO learnai.cloud_workspaces(auth_issuer,auth_subject,snapshot) VALUES($1,$2,$3::jsonb) ON CONFLICT DO NOTHING RETURNING revision',[issuer,sub,JSON.stringify(input.snapshot)]);
  }else{
   q=await client.query('UPDATE learnai.cloud_workspaces SET snapshot=$3::jsonb,revision=revision+1,updated_at=now()'+where+' AND revision=$4 RETURNING revision',[issuer,sub,JSON.stringify(input.snapshot),input.revision]);
  }
  await client.query('COMMIT');
  if(!q.rows.length)return err(res,409,'Newer workspace exists. Resolve the conflict before saving.');
  return res.status(200).json({revision:Number(q.rows[0].revision)});
 }catch{
  if(client)try{await client.query('ROLLBACK')}catch{}
  return err(res,503,'Cloud storage temporarily unavailable');
 }finally{if(client)client.release()}
}
