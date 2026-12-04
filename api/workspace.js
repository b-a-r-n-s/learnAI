import {createRemoteJWKSet,jwtVerify} from 'jose';
import workspace from '../server/workspace.js';
let jwks;
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store, max-age=0');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'})}
 const raw=req.headers.authorization;
 if(typeof raw!=='string'||!/^Bearer [A-Za-z0-9._-]{1,12000}$/.test(raw))return res.status(401).json({error:'Sign in required'});
 if(!process.env.NEON_AUTH_BASE_URL||!process.env.NEON_AUTH_JWKS_URL)return res.status(503).json({error:'Account service unavailable'});
 try{
 const issuer=new URL(process.env.NEON_AUTH_BASE_URL).origin;
 jwks ||= createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL));
 const {payload}=await jwtVerify(raw.slice(7),jwks,{issuer,requiredClaims:['sub','iat','exp']});
 if(typeof payload.sub!=='string'||!payload.sub||payload.sub.length>256)throw Error('Identity');
 }catch{return res.status(401).json({error:'Session expired or invalid'})}
 return res.status(200).json(workspace);
}
