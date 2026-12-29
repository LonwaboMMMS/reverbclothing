import {json,requireShareholder} from "../../_lib/auth.js";
export async function onRequestGet({request,env}){
  const auth=await requireShareholder(request,env); if(auth.error)return auth.error;
  const url=new URL(request.url), range=url.searchParams.get("range")||"30d";
  const days=range==="7d"?7:range==="90d"?90:range==="365d"?365:30;
  const totals=await env.DB.prepare("SELECT COUNT(*) AS orders,COALESCE(SUM(total_cents),0) AS revenue,COALESCE(AVG(total_cents),0) AS average_order,COUNT(DISTINCT customer_id) AS customers FROM orders WHERE payment_status='paid' AND paid_at>=datetime('now',?)").bind("-"+days+" days").first();
  const all=await env.DB.prepare("SELECT COUNT(*) AS orders,COALESCE(SUM(total_cents),0) AS revenue,COUNT(DISTINCT customer_id) AS customers FROM orders WHERE payment_status='paid'").first();
  const pending=await env.DB.prepare("SELECT COUNT(*) AS count FROM orders WHERE payment_status='pending'").first();
  const completed=await env.DB.prepare("SELECT COUNT(*) AS count FROM orders WHERE status IN ('fulfilled','completed') AND payment_status='paid'").first();
  const daily=await env.DB.prepare("SELECT strftime('%Y-%m-%d',paid_at) AS day,COUNT(*) AS orders,COALESCE(SUM(total_cents),0) AS revenue FROM orders WHERE payment_status='paid' AND paid_at>=datetime('now',?) GROUP BY day ORDER BY day").bind("-"+Math.max(days,35)+" days").all();
  const top=await env.DB.prepare("SELECT product_name AS name,SUM(quantity) AS units,SUM(line_total_cents) AS revenue FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.payment_status='paid' GROUP BY product_id,product_name ORDER BY units DESC LIMIT 5").all();
  const categories=await env.DB.prepare("SELECT p.category AS category,COALESCE(SUM(oi.line_total_cents),0) AS revenue FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN products p ON p.id=oi.product_id WHERE o.payment_status='paid' GROUP BY p.category ORDER BY revenue DESC").all();
  const recent=await env.DB.prepare("SELECT order_number,status,payment_status,total_cents,created_at,paid_at FROM orders WHERE payment_status='paid' ORDER BY paid_at DESC LIMIT 12").all();
  return json({range,period:{orders:totals.orders,revenueCents:totals.revenue,averageOrderCents:Math.round(totals.average_order),customers:totals.customers},allTime:{orders:all.orders,revenueCents:all.revenue,customers:all.customers},pendingOrders:pending.count,completedOrders:completed.count,daily:daily.results||[],topProducts:top.results||[],categories:categories.results||[],recentOrders:recent.results||[],currency:"ZAR",generatedAt:new Date().toISOString()});
}