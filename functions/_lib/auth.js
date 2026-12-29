const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
function decodePart(value){return JSON.parse(atob(value.replace(/-/g,"+").replace(/_/g,"/")));}
export async function accessIdentity(request, env){
  const token=request.headers.get("cf-access-jwt-assertion");
  if(!token || !env.CF_ACCESS_TEAM_DOMAIN || !env.CF_ACCESS_AUD) return null;
  try{
    const [head,payload,signature]=token.split(".");
    const h=decodePart(head), p=decodePart(payload);
    if(h.alg!=="RS256" || !p.exp || p.exp*1000<Date.now()) return null;
    const issuer="https://"+env.CF_ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//,"").replace(/\/$/,"");
    if(p.iss!==issuer || !Array.isArray(p.aud) || !p.aud.includes(env.CF_ACCESS_AUD)) return null;
    const keys=await fetch(issuer+"/cdn-cgi/access/certs",{cf:{cacheTtl:300}});
    if(!keys.ok) return null;
    const jwks=await keys.json(), jwk=jwks.keys.find(k=>k.kid===h.kid);
    if(!jwk) return null;
    const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
    const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
    const valid=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,bytes(signature),new TextEncoder().encode(head+"."+payload));
    if(!valid) return null;
    const email=String(p.email||"").trim().toLowerCase();
    return email ? {email,name:String(p.name||"")} : null;
  }catch(_){return null;}
}
export async function requireAdmin(request,env){
  const user=await accessIdentity(request,env);
  if(!user) return {error:json({error:"Sign in through the protected Reverb admin access page."},401)};
  if(user.email!==String(env.ADMIN_EMAIL||"").trim().toLowerCase()) return {error:json({error:"Administrator access required."},403)};
  return {user};
}
export async function requireShareholder(request,env){
  const user=await accessIdentity(request,env);
  if(!user) return {error:json({error:"Please sign in to continue."},401)};
  const member=await env.DB.prepare("SELECT id,full_name,email FROM shareholders WHERE email=? AND active=1").bind(user.email).first();
  if(!member) return {error:json({error:"This email does not have active shareholder access."},403)};
  return {user,member};
}
export {json};
