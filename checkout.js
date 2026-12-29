(() => {
  const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  window.ReverbCheckout={start(cart,container){
    if(!Array.isArray(cart)||!cart.length){container.innerHTML="<h2>Your bag is empty.</h2>";return;}
    container.innerHTML='<h2>Checkout</h2><p>Enter your contact details. You will be redirected to Yoco’s secure hosted payment page.</p><form id="reverbCheckoutForm" style="display:grid;gap:10px;margin-top:18px"><input name="fullName" autocomplete="name" placeholder="Full name" maxlength="120" required style="padding:13px;border:1px solid #deddd8;background:#fff"><input name="email" type="email" autocomplete="email" placeholder="Email address" required style="padding:13px;border:1px solid #deddd8;background:#fff"><input name="phone" type="tel" autocomplete="tel" placeholder="Mobile number" required style="padding:13px;border:1px solid #deddd8;background:#fff"><button type="submit" style="padding:15px;background:#171717;color:#fff;border:0;font-weight:700;letter-spacing:1px">CONTINUE TO YOCO</button><p id="checkoutMessage" role="status" style="font-size:12px;color:#777"></p></form>';
    const form=container.querySelector("#reverbCheckoutForm"),message=container.querySelector("#checkoutMessage"),button=form.querySelector("button");
    form.addEventListener("submit",async e=>{
      e.preventDefault();button.disabled=true;message.textContent="Preparing your secure payment…";
      const fd=new FormData(form),items=cart.map(item=>({productId:Number(item.product.id),colour:item.colour||item.color,size:item.size,quantity:1}));
      try{
        const response=await fetch("/api/orders/create",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({customer:{fullName:fd.get("fullName"),email:fd.get("email"),phone:fd.get("phone")},items})});
        const result=await response.json();if(!response.ok)throw new Error(result.error||"Could not start checkout.");
        message.textContent="Order "+result.orderNumber+" created. Redirecting to Yoco…";
        location.assign(result.checkoutUrl);
      }catch(error){message.textContent=error.message;button.disabled=false;}
    });
  }};
})();