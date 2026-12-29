import {json} from "../../_lib/auth.js";
function equal(a,b){if(a.length!==b.length)return false;let out=0;for(let i=0;i<a.length;i++)out|=a.charCodeAt(i)^b.charCodeAt(i);return out===0;}
async function validSignature(request,raw,secret){
  const id=request.headers.get("webhook-id"),ts=request.headers.get("webhook-timestamp"),header=request.headers.get("webhook-signature");
  if(!id||!ts||!header||!secret)return false;
  const seconds=Number(ts);if(!Number.isFinite(seconds)||Math.abs(Date.now()/1000-seconds)>180)return false;
  const keyBytes=Uint8Array.from(atob(secret.replace(/^whsec_/,"")),c=>c.charCodeAt(0));
  const key=await crypto.subtle.importKey("raw",keyBytes,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const digest=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(id+"."+ts+"."+raw));
  const expected=btoa(String.fromCharCode(...new Uint8Array(digest)));
  return header.split(" ").some(part=>{const pair=part.split(",");return pair[0]==="v1"&&equal(pair.slice(1).join(","),expected);});
}
async function releaseStock(env,orderId){
  const changed=await env.DB.prepare("UPDATE orders SET payment_status='failed',status='payment_failed',updated_at=CURRENT_TIMESTAMP WHERE id=? AND payment_status='pending'").bind(orderId).run();
  if(!changed.meta.changes)return;
  const items=await env.DB.prepare("SELECT variant_id,quantity FROM order_items WHERE order_id=?").bind(orderId).all();
  if(items.results?.length)await env.DB.batch(items.results.map(x=>env.DB.prepare("UPDATE product_variants SET stock_quantity=stock_quantity+? WHERE id=?").bind(x.quantity,x.variant_id)));
}
export async function onRequestPost({request,env}){
  const raw=await request.text();
  if(!await validSignature(request,raw,env.YOCO_WEBHOOK_SECRET))return json({error:"Invalid webhook signature."},401);
  let event;try{event=JSON.parse(raw);}catch(_){return json({error:"Invalid event."},400);}
  if(!event.id||!event.type)return json({error:"Malformed event."},400);
  const seen=await env.DB.prepare("SELECT event_id FROM webhook_events WHERE event_id=?").bind(event.id).first();
  if(seen)return json({received:true,duplicate:true});
  const payload=event.payload||{},checkoutId=payload.metadata?.checkoutId||payload.id;
  if(event.type==="payment.succeeded"&&checkoutId){
    const checkoutResponse=await fetch("https://payments.yoco.com/api/checkouts/"+encodeURIComponent(checkoutId),{headers:{Authorization:"Bearer "+env.YOCO_SECRET_KEY}});
    if(!checkoutResponse.ok)return json({error:"Could not verify checkout with Yoco."},502);
    const checkout=await checkoutResponse.json(),orderId=checkout.metadata?.orderId||payload.metadata?.orderId;
    if(checkout.status!=="completed"||!orderId)return json({error:"Checkout is not confirmed as completed."},400);
    const order=await env.DB.prepare("SELECT id,total_cents,payment_status FROM orders WHERE id=? AND yoco_checkout_id=?").bind(orderId,checkoutId).first();
    if(!order||order.total_cents!==Number(checkout.amount)||checkout.currency!=="ZAR")return json({error:"Order amount or currency mismatch."},409);
    await env.DB.batch([
      env.DB.prepare("UPDATE orders SET payment_status='paid',status='paid',paid_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND payment_status!='paid'").bind(orderId),
      env.DB.prepare("INSERT OR IGNORE INTO webhook_events(event_id,event_type) VALUES(?,?)").bind(event.id,event.type)
    ]);
  }else{
    await env.DB.prepare("INSERT OR IGNORE INTO webhook_events(event_id,event_type) VALUES(?,?)").bind(event.id,event.type).run();
    if(event.type==="payment.failed"){
      let order=await env.DB.prepare("SELECT id FROM orders WHERE yoco_checkout_id=?").bind(checkoutId).first();
      if(!order&&payload.metadata?.orderId)order=await env.DB.prepare("SELECT id FROM orders WHERE id=?").bind(payload.metadata.orderId).first();
      if(order)await releaseStock(env,order.id);
    }else if(event.type==="checkout.expired"){
      const order=await env.DB.prepare("SELECT id FROM orders WHERE yoco_checkout_id=?").bind(checkoutId).first();
      if(order)await env.DB.prepare("UPDATE orders SET status='payment_expired',updated_at=CURRENT_TIMESTAMP WHERE id=? AND payment_status='pending'").bind(order.id).run();
    }
  }
  return json({received:true});
}
