import {json,requireAdmin} from "../../_lib/auth.js";
export async function onRequestGet({request,env}){
  const auth=await requireAdmin(request,env); if(auth.error)return auth.error;
  const rows=await env.DB.prepare("SELECT id,email,full_name,active,invited_at,created_at FROM shareholders ORDER BY created_at DESC").all();
  return json({shareholders:rows.results||[]});
}
export async function onRequestPost({request,env}){
  const auth=await requireAdmin(request,env); if(auth.error)return auth.error;
  let body;try{body=await request.json();}catch(_){return json({error:"Invalid JSON body."},400);}
  const email=String(body.email||"").trim().toLowerCase(), name=String(body.fullName||"").trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!name||name.length>120)return json({error:"Enter a valid email address and full name."},400);
  const id=crypto.randomUUID();
  try{
    await env.DB.prepare("INSERT INTO shareholders(id,email,full_name,active) VALUES(?,?,?,1)").bind(id,email,name).run();
    return json({shareholder:{id,email,full_name:name,active:1},message:"Shareholder access added. They can sign in using this email once Cloudflare Access is configured."},201);
  }catch(e){return json({error:"That email may already be on the shareholder list."},409);}
}
export async function onRequestPatch({request,env}){
  const auth=await requireAdmin(request,env); if(auth.error)return auth.error;
  let body;try{body=await request.json();}catch(_){return json({error:"Invalid JSON body."},400);}
  if(!body.id || ![0,1].includes(Number(body.active)))return json({error:"A shareholder ID and active state are required."},400);
  const result=await env.DB.prepare("UPDATE shareholders SET active=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(Number(body.active),String(body.id)).run();
  if(!result.meta.changes)return json({error:"Shareholder not found."},404);
  return json({ok:true});
}
export async function onRequestDelete({request,env}){
  const auth=await requireAdmin(request,env); if(auth.error)return auth.error;
  let body;try{body=await request.json();}catch(_){return json({error:"Invalid JSON body."},400);}
  if(!body.id)return json({error:"Shareholder ID required."},400);
  await env.DB.prepare("DELETE FROM shareholders WHERE id=?").bind(String(body.id)).run();
  return json({ok:true});
}
