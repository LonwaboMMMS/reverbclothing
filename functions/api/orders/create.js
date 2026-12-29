import {json} from "../../_lib/auth.js";
const fail=(message,status=400)=>json({error:message},status);
async function releaseStock(env,orderId){
  const changed=await env.DB.prepare("UPDATE orders SET payment_status='failed',status='payment_failed',updated_at=CURRENT_TIMESTAMP WHERE id=? AND payment_status='pending'").bind(orderId).run();
  if(!changed.meta.changes)return;
  const items=await env.DB.prepare("SELECT variant_id,quantity FROM order_items WHERE order_id=?").bind(orderId).all();
  if(items.results?.length)await env.DB.batch(items.results.map(x=>env.DB.prepare("UPDATE product_variants SET stock_quantity=stock_quantity+? WHERE id=?").bind(x.quantity,x.variant_id)));
}
export async function onRequestPost({request,env}){
  if(!env.YOCO_SECRET_KEY)return fail("Payments are not configured yet.",503);
  let body;try{body=await request.json();}catch(_){return fail("Invalid request.");}
  const customer=body.customer||{},name=String(customer.fullName||"").trim(),email=String(customer.email||"").trim().toLowerCase(),phone=String(customer.phone||"").trim();
  if(!name||name.length>120||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!phone)return fail("Enter your name, valid email and phone number.");
  if(!Array.isArray(body.items)||!body.items.length||body.items.length>30)return fail("Your bag is empty or contains too many items.");
  const orderId=crypto.randomUUID(),orderNumber="RVB-"+new Date().toISOString().slice(0,10).replace(/-/g,"")+"-"+crypto.randomUUID().slice(0,6).toUpperCase();
  let subtotal=0,lines=[];
  for(const item of body.items){
    const productId=Number(item.productId),quantity=Number(item.quantity||1),colour=String(item.colour||""),size=String(item.size||"");
    if(!Number.isInteger(productId)||!Number.isInteger(quantity)||quantity<1||quantity>10)return fail("Invalid product quantity.");
    const row=await env.DB.prepare("SELECT p.id,p.name,p.price_cents,v.id AS variant_id,v.stock_quantity FROM products p JOIN product_variants v ON v.product_id=p.id WHERE p.id=? AND p.active=1 AND v.colour=? AND v.size=?").bind(productId,colour,size).first();
    if(!row)return fail("One of the selected product options is no longer available.",409);
    if(row.stock_quantity<quantity)return fail("Insufficient stock for "+row.name+" / "+colour+" / "+size+".",409);
    subtotal+=row.price_cents*quantity;lines.push({...row,colour,size,quantity,lineTotal:row.price_cents*quantity});
  }
  if(subtotal<100)return fail("Order total is invalid.");
  try{
    await env.DB.prepare("INSERT INTO customers(id,email,full_name,phone) VALUES(?,?,?,?) ON CONFLICT(email) DO UPDATE SET full_name=excluded.full_name,phone=excluded.phone").bind(crypto.randomUUID(),email,name,phone).run();
    const savedCustomer=await env.DB.prepare("SELECT id FROM customers WHERE email=?").bind(email).first();
    const statements=[env.DB.prepare("INSERT INTO orders(id,order_number,customer_id,subtotal_cents,total_cents) VALUES(?,?,?,?,?)").bind(orderId,orderNumber,savedCustomer.id,subtotal,subtotal)];
    for(const line of lines)statements.push(env.DB.prepare("INSERT INTO order_items(order_id,product_id,variant_id,product_name,colour,size,unit_price_cents,quantity,line_total_cents) VALUES(?,?,?,?,?,?,?,?,?)").bind(orderId,line.id,line.variant_id,line.name,line.colour,line.size,line.price_cents,line.quantity,line.lineTotal));
    await env.DB.batch(statements);
  }catch(e){return fail(String(e.message||"").includes("INSUFFICIENT_STOCK")?"Stock changed while placing your order. Please try again.":"Could not create the order.",409);}
  const origin=new URL(request.url).origin;
  const yoco=await fetch("https://payments.yoco.com/api/checkouts",{method:"POST",headers:{"Authorization":"Bearer "+env.YOCO_SECRET_KEY,"Content-Type":"application/json","Idempotency-Key":orderId},body:JSON.stringify({amount:subtotal,currency:"ZAR",clientReferenceId:orderNumber,metadata:{orderId,orderNumber},successRedirectUrl:origin+"/payment/success.html?order="+encodeURIComponent(orderNumber),cancelRedirectUrl:origin+"/payment/cancel.html?order="+encodeURIComponent(orderNumber),failureRedirectUrl:origin+"/payment/failed.html?order="+encodeURIComponent(orderNumber)})});
  const result=await yoco.json().catch(()=>({}));
  if(!yoco.ok||!result.redirectUrl||!result.id){
    await releaseStock(env,orderId);
    return fail("Yoco could not start the payment. Please try again.",502);
  }
  await env.DB.prepare("UPDATE orders SET yoco_checkout_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(result.id,orderId).run();
  return json({orderNumber,checkoutUrl:result.redirectUrl},201);
}
