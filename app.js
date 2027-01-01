let supabase;
async function getSupabase(){if(!supabase){const module=await import("./supabase.js");supabase=module.supabase;}return supabase;}
let products=[
{id:1,name:"Wireless Bluetooth Headphones",category:"Electronics",price:1499,emoji:"🎧",color:"#e8e9f8"},
{id:2,name:"Smart Fitness Watch",category:"Electronics",price:2199,emoji:"⌚",color:"#e5eff0"},
{id:3,name:"Everyday Running Shoes",category:"Fashion",price:1799,emoji:"👟",color:"#f5e9df"},
{id:4,name:"Classic Everyday Backpack",category:"Fashion",price:999,emoji:"🎒",color:"#e9e6df"},
{id:5,name:"Insulated Water Bottle",category:"Home",price:399,emoji:"🧴",color:"#e2f0e8"},
{id:6,name:"Desk Study Lamp",category:"Home",price:749,emoji:"💡",color:"#f5edda"},
{id:7,name:"Skincare Essentials Set",category:"Beauty",price:899,emoji:"🧴",color:"#f4e4ed"},
{id:8,name:"Portable Bluetooth Speaker",category:"Electronics",price:1299,emoji:"🔊",color:"#e9e5f3"}
];
const $=id=>document.getElementById(id),money=n=>"₹"+n.toLocaleString("en-IN");
let catalogLoaded=false;
function loadCart(){
  try{
    const raw=JSON.parse(localStorage.getItem("wowkat-cart")||"[]");
    if(!Array.isArray(raw)) return [];
    return raw.filter(x=>x&&typeof x.id==="string"&&(!catalogLoaded||products.some(p=>String(p.id)===x.id))&&Number.isSafeInteger(x.qty)&&x.qty>0)
      .map(x=>({id:x.id,qty:Math.min(x.qty,99)}));
  }catch{return [];}
}
let cart=loadCart(),activeCategory="All",query="";
function save(){localStorage.setItem("wowkat-cart",JSON.stringify(cart));$("cartCount").textContent=cart.reduce((s,x)=>s+x.qty,0)}
function renderCategories(){const cats=["All",...new Set(products.map(p=>p.category))];$("categories").innerHTML=cats.map(c=>'<button class="category '+(activeCategory===c?"active":"")+'" data-category="'+c+'">'+c+'</button>').join("");$("categories").querySelectorAll("button").forEach(b=>b.onclick=()=>{activeCategory=b.dataset.category;renderCategories();renderProducts()})}
function renderProducts(){const shown=products.filter(p=>(activeCategory==="All"||p.category===activeCategory)&&(p.name+" "+p.category).toLowerCase().includes(query));$("sectionTitle").textContent=query?"Search results":activeCategory==="All"?"Popular products":activeCategory+" products";$("resultCount").textContent=shown.length+" products";$("products").innerHTML=shown.length?shown.map(p=>'<article class="product-card"><div class="product-art" style="background:'+p.color+'"><span class="product-fallback" aria-hidden="true">'+safeText(p.emoji||"🛍️")+'</span>'+(safeImageUrl(p.image_url)?'<img src="'+safeImageUrl(p.image_url)+'" alt="" loading="lazy">':"")+'</div><div class="product-info"><span class="product-category">'+safeText(p.category)+'</span><h3>'+safeText(p.name)+'</h3><p class="price">'+money(p.price)+'</p><button class="add-button" data-add="'+safeText(p.id)+'">Add to cart</button></div></article>').join(""):'<div class="empty-state">No products found. Try another search.</div>';$("products").querySelectorAll(".product-art img").forEach(img=>img.addEventListener("error",()=>img.remove(),{once:true}));}
$("products").addEventListener("click",event=>{const button=event.target.closest("button[data-add]");if(!button||!$("products").contains(button))return;event.preventDefault();addToCart(button.dataset.add);});
function addToCart(id){id=String(id);const product=products.find(p=>String(p.id)===id);if(!product)return;const item=cart.find(x=>x.id===id);if(item){if(item.qty>=99){toast("Maximum quantity is 99");return;}item.qty++;}else cart.push({id,qty:1});save();toast("Added to your cart")}
function updateQty(id,delta){id=String(id);const item=cart.find(x=>x.id===id);if(item){item.qty=Math.min(99,item.qty+delta);}cart=cart.filter(x=>x.qty>0);save();renderCart()}
function renderCart(){
 const items=cart.map(x=>({...products.find(p=>String(p.id)===String(x.id)),qty:x.qty})).filter(p=>p.id);
 const total=items.reduce((s,p)=>s+p.price*p.qty,0);
 $("drawerContent").innerHTML=items.length?items.map(p=>'<div class="cart-item"><div class="cart-emoji">'+p.emoji+'</div><div class="cart-item-info"><b>'+p.name+'</b><p>'+money(p.price)+'</p><div class="qty"><button data-qty="'+p.id+'" data-delta="-1" aria-label="Decrease '+p.name+' quantity">−</button><span>'+p.qty+'</span><button data-qty="'+p.id+'" data-delta="1" aria-label="Increase '+p.name+' quantity">+</button></div></div></div>').join("")+'<div class="total"><span>Demo subtotal</span><span>'+money(total)+'</span></div><button class="checkout" id="checkoutBtn">Continue to checkout</button><p class="eyebrow" style="margin-top:12px">SECURE CHECKOUT — PAYMENT NOT ENABLED</p>':'<div class="empty">Your cart is empty.<br><br>Add a product to get started.</div>';
 $("drawerContent").querySelectorAll("[data-qty]").forEach(b=>b.onclick=()=>updateQty(b.dataset.qty,Number(b.dataset.delta)));
 const checkout=$("checkoutBtn");
 if(checkout)checkout.onclick=showCheckoutForm;
}
async function showCheckoutForm(){
 try{
  const client=await getSupabase();
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user){toast("Please sign in before checkout.");showAuth();return;}
  const items=cart.map(x=>({product_id:String(x.id),quantity:x.qty}));
  if(items.some(item=>!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.product_id))){toast("These are demo products. Live ordering will start after database products are connected.");return;}
  $("drawerContent").insertAdjacentHTML("beforeend",'<form id="checkoutForm" class="auth-form" style="margin-top:18px"><label for="shipName">Full name</label><input id="shipName" required minlength="2" autocomplete="name"><label for="shipPhone">Phone number</label><input id="shipPhone" required minlength="8" autocomplete="tel"><label for="shipAddress">Delivery address</label><textarea id="shipAddress" required minlength="8" rows="3" style="width:100%"></textarea><p id="checkoutError" class="auth-error" role="alert"></p><button class="checkout" type="submit">Place order (payment pending)</button></form>');
  $("checkoutBtn").disabled=true;
  $("checkoutForm").onsubmit=async event=>{
   event.preventDefault();const submit=$("checkoutForm").querySelector('button[type="submit"]');submit.disabled=true;$("checkoutError").textContent="Placing order securely…";
   try{
    const {data:orderId,error:orderError}=await client.rpc("wowkat_checkout",{p_items:items,p_shipping_name:$("shipName").value.trim(),p_shipping_phone:$("shipPhone").value.trim(),p_shipping_address:$("shipAddress").value.trim()});
    if(orderError)throw orderError;
    cart=[];save();renderCart();$("drawerContent").innerHTML='<div class="empty"><b>Order placed.</b><br><br>Order reference: '+String(orderId)+'<br>Payment status: Pending. No payment was collected.</div>';
   }catch(error){$("checkoutError").textContent=error?.message||"Checkout unavailable. Please try again.";submit.disabled=false;}
  };
 }catch(error){toast("Account service unavailable. Please try again later.");}
}
function openDrawer(title){$("drawerTitle").textContent=title;$("overlay").classList.remove("hidden");renderCart()}
let selectedRole="customer";
function showAuth(role="customer"){ selectedRole=role; document.querySelectorAll(".auth-tab").forEach(tab=>tab.classList.toggle("active",tab.dataset.role===role)); $("authTitle").textContent=role==="seller"?"Seller Login":"Customer Login"; $("authOverlay").classList.remove("hidden"); $("loginError").textContent=""; }
document.querySelectorAll(".auth-tab").forEach(button=>button.addEventListener("click",()=>{selectedRole=button.dataset.role;document.querySelectorAll(".auth-tab").forEach(tab=>tab.classList.toggle("active",tab===button));$("authTitle").textContent=selectedRole==="seller"?"Seller Login":"Customer Login";$("loginError").textContent="";}));
$("accountBtn").onclick=showAuth;
$("closeAuth").onclick=()=>$("authOverlay").classList.add("hidden");
$("authOverlay").addEventListener("click",event=>{if(event.target===$("authOverlay"))$("authOverlay").classList.add("hidden")});
async function refreshAuthUI(){
 const client=await getSupabase();
 const {data:{user}}=await client.auth.getUser();
 $("authLogout").classList.toggle("hidden",!user);
 $("authTabs").classList.toggle("hidden",!!user);
 $("loginForm").classList.toggle("hidden",!!user);
 $("authTitle").textContent=user?"Signed in: "+user.email:"Welcome to WOWKAT";
 if(user){const {data:application}=await client.from("seller_applications").select("status").eq("user_id",user.id).maybeSingle();$("authMessage").classList.remove("hidden");$("authMessage").textContent=application?"Seller application: "+application.status:"Customer account is active.";const sellerBtn=$("applySellerBtn");if(sellerBtn)sellerBtn.classList.toggle("hidden",!!application&&application.status!=="rejected");}else $("authMessage").classList.add("hidden");
 await loadDashboard();
}
let otpEmail="";
$("loginForm").addEventListener("submit",async event=>{
 event.preventDefault();
 const email=$("loginEmail").value.trim().toLowerCase();
 if(!email){$("loginError").textContent="Enter your email address.";return;}
 $("loginError").textContent="Sending one-time code…";
 $("sendOtpBtn").disabled=true;
 try{
  const client=await getSupabase();
  const {error}=await client.auth.signInWithOtp({email,options:{shouldCreateUser:selectedRole!=="seller",data:{role:"customer"}}});
  if(error)throw error;
  otpEmail=email;
  $("otpEmailLabel").textContent="Code sent to "+email;
  $("otpGroup").classList.remove("hidden");
  $("verifyOtpBtn").classList.remove("hidden");
  $("loginError").textContent="Check your email for the 6-digit code. It may take a minute.";
  $("otpCode").focus();
 }catch(error){
  $("loginError").textContent=error?.message||"Could not send code. Wait before trying again.";
 }finally{$("sendOtpBtn").disabled=false;}
});
$("verifyOtpBtn").onclick=async()=>{
 const token=$("otpCode").value.trim();
 if(!otpEmail||!/^\\d{6}$/.test(token)){$("loginError").textContent="Enter the 6-digit code from your email.";return;}
 $("verifyOtpBtn").disabled=true;$("loginError").textContent="Verifying code…";
 try{
  const client=await getSupabase();
  const {data,error}=await client.auth.verifyOtp({email:otpEmail,token,type:"email"});
  if(error)throw error;
  if(selectedRole==="seller"){
   const {data:application,error:appError}=await client.from("seller_applications").select("status").eq("user_id",data.user.id).maybeSingle();
   if(appError)throw appError;
   if(application?.status!=="approved"){
    await refreshAuthUI();
    $("loginError").textContent=application?.status==="pending"?"Seller application is pending admin approval.":"No approved seller account found. Apply for seller access first.";
    return;
   }
   location.assign("/seller-dashboard");return;
  }
  location.assign("/customer-dashboard");
 }catch(error){$("loginError").textContent=error?.message||"Invalid or expired code. Request a new code.";}
 finally{$("verifyOtpBtn").disabled=false;}
};
$("signupBtn").onclick=()=>{$("loginForm").requestSubmit();};
$("authLogout").onclick=async()=>{try{const client=await getSupabase();await client.auth.signOut();await refreshAuthUI();}catch(error){$("authMessage").textContent="Account service unavailable. Please try again when connected.";$("authMessage").classList.remove("hidden");}};
(async()=>{try{const client=await getSupabase();client.auth.onAuthStateChange(()=>refreshAuthUI());await refreshAuthUI();}catch(error){$("authMessage").textContent="Account service unavailable. Shopping demo is still available.";$("authMessage").classList.remove("hidden");}})();
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2200)}
$("searchForm").addEventListener("submit",e=>{e.preventDefault();query=$("searchInput").value.trim().toLowerCase();renderProducts();$("products").scrollIntoView({behavior:"smooth"})});
$("cartBtn").onclick=()=>openDrawer("Your cart");$("closeDrawer").onclick=()=>$("overlay").classList.add("hidden");$("overlay").onclick=e=>{if(e.target===$("overlay"))$("overlay").classList.add("hidden")};document.addEventListener("keydown",e=>{if(e.key==="Escape")$("overlay").classList.add("hidden")});$("year").textContent=new Date().getFullYear();renderCategories();renderProducts();save();
(async()=>{try{
 const client=await getSupabase();
 const {data,error}=await client.from("products").select("id,name,description,category,price,stock,image_url").eq("status","active").order("created_at",{ascending:false}).limit(100);
 if(error)throw error;
 if(Array.isArray(data)&&data.length){
  const palette=["#e8e9f8","#e5eff0","#f5e9df","#e9e6df","#e2f0e8","#f5edda","#f4e4ed","#e9e5f3"];
  const icons={Electronics:"🎧",Fashion:"👟",Home:"🏠",Beauty:"🧴",General:"🛍️"};
  products=data.map((p,i)=>({id:p.id,name:p.name,description:p.description||"",category:p.category||"General",price:Number(p.price),stock:Number(p.stock),image_url:p.image_url||"",emoji:icons[p.category]||"🛍️",color:palette[i%palette.length]}));
 }
 catalogLoaded=true;
 cart=loadCart();save();renderCategories();renderProducts();
}catch(error){catalogLoaded=true;cart=loadCart();save();console.info("WOWKAT is showing demo catalogue until the live product database is available.");}})();
console.info("WOWKAT storefront ready — database catalogue loads when available");

const sellerBtn=$("applySellerBtn"),sellerForm=$("sellerApplicationForm");
if(sellerBtn&&sellerForm){sellerBtn.onclick=()=>sellerForm.classList.toggle("hidden");sellerForm.addEventListener("submit",async event=>{event.preventDefault();const button=sellerForm.querySelector("button[type=submit]");button.disabled=true;const message=$("sellerApplyMessage");message.textContent="Submitting application…";try{const client=await getSupabase();const {data,error}=await client.rpc("wowkat_request_seller",{p_business_name:$("sellerBusiness").value.trim(),p_contact_phone:$("sellerPhone").value.trim(),p_address:$("sellerAddress").value.trim(),p_tax_id:$("sellerTax").value.trim()||null});if(error)throw error;message.textContent="Application submitted. Status: pending admin approval.";sellerForm.classList.add("hidden");sellerBtn.classList.add("hidden");$("authMessage").textContent="Seller application: pending";}catch(error){message.textContent=error?.message||"Could not submit application.";button.disabled=false;}});}

function safeText(value){return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
function safeImageUrl(value){try{const url=new URL(String(value||""),location.href);return url.protocol==="https:"||url.protocol==="http:"?safeText(url.href):"";}catch{return "";}}
async function loadDashboard(){
 const client=await getSupabase();const {data:{user}}=await client.auth.getUser();const root=$("dashboard");if(!root)return;
 if(!user){root.classList.add("hidden");$("dashboardBtn")?.classList.add("hidden");return;}
 const isAdmin=user.app_metadata?.role==="admin";
 const {data:application}=await client.from("seller_applications").select("status,business_name").eq("user_id",user.id).maybeSingle();
 const sellerApproved=application?.status==="approved";
 $("dashboardBtn")?.classList.remove("hidden");
 const path=(location.pathname.endsWith("/")?location.pathname.slice(0,-1):location.pathname)||"/";
 const wantsSeller=path==="/seller-dashboard";
 const wantsCustomer=path==="/customer-dashboard";
 root.classList.toggle("hidden",!wantsSeller&&!wantsCustomer);
 if(wantsSeller&&!sellerApproved&&!isAdmin){location.replace("/customer-dashboard");return;}
 $("dashboardTitle").textContent=isAdmin?"Admin dashboard":wantsSeller?"Seller dashboard":"Customer dashboard";
 $("customerPanel")?.classList.toggle("hidden",wantsSeller&&!isAdmin);
 $("sellerPanel").classList.toggle("hidden",!wantsSeller||!sellerApproved||isAdmin);$("adminPanel").classList.toggle("hidden",!isAdmin);
 if(!wantsSeller||isAdmin) await loadCustomerOrders(client,user.id);
 if(wantsSeller&&sellerApproved&&!isAdmin){await loadSellerProducts(client,user.id);await loadSellerOperations(client,user.id);}
 if(isAdmin){await loadAdminQueues(client);await loadAdminOperations(client);}
}
async function loadCustomerOrders(client,userId){
 const box=$("customerOrders");if(!box)return;
 const [orders,returns]=await Promise.all([
  client.from("orders").select("id,status,payment_status,total,created_at,order_items(id,product_name,quantity,unit_price)").eq("customer_id",userId).order("created_at",{ascending:false}).limit(50),
  client.from("returns").select("id,order_item_id,status,reason").eq("customer_id",userId)
 ]);
 if(orders.error){box.innerHTML='<p class="dash-error">'+safeText(orders.error.message)+'</p>';return;}
 if(returns.error){box.innerHTML='<p class="dash-error">'+safeText(returns.error.message)+'</p>';return;}
 const returnByItem=new Map((returns.data||[]).map(r=>[r.order_item_id,r]));
 const rows=orders.data||[];
 box.innerHTML=rows.length?rows.map(o=>'<article class="dash-item customer-order"><div><b>Order '+safeText(o.id.slice(0,8))+' · '+safeText(o.status)+'</b><small>'+new Date(o.created_at).toLocaleDateString('en-IN')+' · Payment '+safeText(o.payment_status)+' · '+money(Number(o.total))+'</small><div class="customer-order-items">'+(o.order_items||[]).map(i=>{const r=returnByItem.get(i.id);const eligible=o.status==='delivered'&&!r;return '<div class="customer-order-item"><span>'+safeText(i.product_name)+' × '+i.quantity+' · '+money(Number(i.unit_price)*i.quantity)+'</span>'+(r?'<small>Return: '+safeText(r.status)+'</small>':eligible?'<button class="dash-primary" data-return-item="'+safeText(i.id)+'" data-order-id="'+safeText(o.id)+'">Request return</button>':'')+'</div>';}).join("")+'</div></div></article>').join(""):'<p class="dash-muted">You have not placed an order yet.</p>';
 box.querySelectorAll("[data-return-item]").forEach(btn=>btn.onclick=async()=>{
  const reason=prompt("Please enter the reason for return (at least 5 characters):");
  if(reason===null)return;
  if(reason.trim().length<5){toast("Please enter a clearer return reason.");return;}
  btn.disabled=true;
  try{
   const {error}=await client.from("returns").insert({order_id:btn.dataset.orderId,order_item_id:btn.dataset.returnItem,customer_id:userId,reason:reason.trim(),status:"requested"});
   if(error)throw error;
   toast("Return request submitted for review.");
   await loadCustomerOrders(client,userId);
  }catch(e){toast(e.message||"Return request failed.");btn.disabled=false;}
 });
}
async function loadSellerProducts(client,userId){
 const {data,error}=await client.from("products").select("id,name,price,stock,status,created_at").eq("seller_id",userId).order("created_at",{ascending:false});
 const list=$("sellerProducts");if(!list)return;if(error){list.textContent="Could not load products: "+error.message;return;}
 list.innerHTML=(data||[]).length?(data||[]).map(p=>'<div class="dash-item"><div><b>'+safeText(p.name)+'</b><small>₹'+Number(p.price).toLocaleString("en-IN")+' · Stock '+p.stock+' · '+safeText(p.status)+'</small></div></div>').join(""):'<p class="dash-muted">No products yet. Add your first product above.</p>';
}
async function loadAdminQueues(client){
 const [s,p]=await Promise.all([client.from("seller_applications").select("id,business_name,contact_phone,address,created_at").eq("status","pending").order("created_at",{ascending:true}),client.from("products").select("id,name,price,stock,category").eq("status","pending").order("created_at",{ascending:true})]);
 const sellers=$("adminSellers"),productsBox=$("adminProducts");
 if(sellers)sellers.innerHTML=s.error?'<p class="dash-error">'+safeText(s.error.message)+'</p>':(s.data||[]).length?s.data.map(x=>'<article class="dash-item"><div><b>'+safeText(x.business_name)+'</b><small>'+safeText(x.contact_phone)+' · '+safeText(x.address)+'</small></div><div class="dash-actions"><button data-seller-review="'+x.id+'" data-decision="approved">Approve</button><button data-seller-review="'+x.id+'" data-decision="rejected">Reject</button></div></article>').join(""):'<p class="dash-muted">No pending seller applications.</p>';
 if(productsBox)productsBox.innerHTML=p.error?'<p class="dash-error">'+safeText(p.error.message)+'</p>':(p.data||[]).length?p.data.map(x=>'<article class="dash-item"><div><b>'+safeText(x.name)+'</b><small>'+safeText(x.category)+' · ₹'+Number(x.price).toLocaleString("en-IN")+' · Stock '+x.stock+'</small></div><div class="dash-actions"><button data-product-review="'+x.id+'" data-decision="active">Approve</button><button data-product-review="'+x.id+'" data-decision="rejected">Reject</button></div></article>').join(""):'<p class="dash-muted">No pending products.</p>';
 sellers?.querySelectorAll("[data-seller-review]").forEach(btn=>btn.onclick=async()=>{btn.disabled=true;try{const {error}=await client.rpc("wowkat_admin_review_seller",{p_application_id:btn.dataset.sellerReview,p_decision:btn.dataset.decision,p_note:null});if(error)throw error;toast("Seller application "+btn.dataset.decision);await loadAdminQueues(client);}catch(e){toast(e.message||"Review failed");btn.disabled=false;}});
 productsBox?.querySelectorAll("[data-product-review]").forEach(btn=>btn.onclick=async()=>{btn.disabled=true;try{const {error}=await client.rpc("wowkat_admin_review_product",{p_product_id:btn.dataset.productReview,p_decision:btn.dataset.decision});if(error)throw error;toast("Product "+btn.dataset.decision);await loadAdminQueues(client);}catch(e){toast(e.message||"Review failed");btn.disabled=false;}});
}
$("dashboardBtn")?.addEventListener("click",async()=>{const client=await getSupabase();const {data:{user}}=await client.auth.getUser();if(!user)return;const {data:application}=await client.from("seller_applications").select("status").eq("user_id",user.id).maybeSingle();location.assign(application?.status==="approved"&&user.app_metadata?.role!=="admin"?"/seller-dashboard":"/customer-dashboard");});
$("productForm")?.addEventListener("submit",async event=>{event.preventDefault();const button=$("productForm").querySelector('button[type="submit"]');button.disabled=true;$("productMessage").textContent="Saving product…";try{const client=await getSupabase();const {data:{user}}=await client.auth.getUser();if(!user)throw new Error("Please sign in again.");const {error}=await client.from("products").insert({seller_id:user.id,name:$("productName").value.trim(),description:$("productDescription").value.trim(),category:$("productCategory").value,price:Number($("productPrice").value),stock:Number($("productStock").value),status:"pending"});if(error)throw error;$("productForm").reset();$("productMessage").textContent="Product submitted for admin approval.";await loadSellerProducts(client,user.id);}catch(e){$("productMessage").textContent=e.message||"Could not save product.";}finally{button.disabled=false;}});

async function loadSellerOperations(client,userId){
 const ordersBox=$("sellerOrders"),returnsBox=$("sellerReturns"),walletBox=$("sellerWallet");
 const [orders,returns,wallet,withdrawals]=await Promise.all([
  client.from("orders").select("id,status,payment_status,total,created_at,order_items(id,product_name,quantity,unit_price)").order("created_at",{ascending:false}).limit(50),
  client.from("returns").select("id,order_id,reason,status,created_at,order_item_id").order("created_at",{ascending:false}).limit(50),
  client.from("seller_wallets").select("available_balance,pending_balance").eq("seller_id",userId).maybeSingle(),
  client.from("withdrawal_requests").select("id,amount,status,payout_method,created_at").eq("seller_id",userId).order("created_at",{ascending:false}).limit(10)
 ]);
 if(ordersBox){
  if(orders.error)ordersBox.textContent="Could not load orders: "+orders.error.message;
  else{
   const rows=(orders.data||[]).map(o=>({...o,order_items:(o.order_items||[]).filter(i=>i)})).filter(o=>o.order_items.length);
   ordersBox.innerHTML=rows.length?rows.map(o=>{const next={placed:"confirmed",confirmed:"packed",packed:"shipped"}[o.status];return '<article class="dash-item"><div><b>Order '+safeText(o.id.slice(0,8))+' · '+safeText(o.status)+'</b><small>'+o.order_items.map(i=>safeText(i.product_name)+' × '+i.quantity).join(" · ")+'<br>Payment: '+safeText(o.payment_status)+' · Order total ₹'+Number(o.total).toLocaleString("en-IN")+'</small></div>'+(next?'<button class="dash-primary" data-order-next="'+o.id+'" data-next-status="'+next+'">Mark '+next+'</button>':'')+'</article>'}).join(""):'<p class="dash-muted">No seller orders yet.</p>';
   ordersBox.querySelectorAll("[data-order-next]").forEach(btn=>btn.onclick=async()=>{btn.disabled=true;try{const {error}=await client.rpc("wowkat_seller_update_order",{p_order_id:btn.dataset.orderNext,p_status:btn.dataset.nextStatus});if(error)throw error;toast("Order marked "+btn.dataset.nextStatus);await loadSellerOperations(client,userId);}catch(e){toast(e.message||"Order update failed");btn.disabled=false;}});
  }
 }
 if(returnsBox)returnsBox.innerHTML=returns.error?'<p class="dash-error">'+safeText(returns.error.message)+'</p>':(returns.data||[]).length?returns.data.map(r=>'<article class="dash-item"><div><b>Return '+safeText(r.id.slice(0,8))+' · '+safeText(r.status)+'</b><small>Order '+safeText(r.order_id.slice(0,8))+' · '+safeText(r.reason)+'</small></div></article>').join(""):'<p class="dash-muted">No return requests visible.</p>';
 if(walletBox){
  if(wallet.error)walletBox.textContent="Could not load wallet: "+wallet.error.message;
  else walletBox.innerHTML='<div class="wallet-balance"><div><small>Available balance</small><b>₹'+Number(wallet.data?.available_balance||0).toLocaleString("en-IN")+'</b></div><div><small>Pending balance</small><b>₹'+Number(wallet.data?.pending_balance||0).toLocaleString("en-IN")+'</b></div></div>'+(withdrawals.error?'<p class="dash-error">'+safeText(withdrawals.error.message)+'</p>':(withdrawals.data||[]).map(w=>'<p class="dash-muted">Withdrawal ₹'+Number(w.amount).toLocaleString("en-IN")+' · '+safeText(w.status)+' · '+safeText(w.payout_method)+'</p>').join(""));
 }
}
$("withdrawForm")?.addEventListener("submit",async event=>{
 event.preventDefault();const button=$("withdrawForm").querySelector('button[type="submit"]');button.disabled=true;$("withdrawMessage").textContent="Submitting withdrawal request…";
 try{const client=await getSupabase();const {data:{user}}=await client.auth.getUser();if(!user)throw new Error("Please sign in again.");const details=$("withdrawDetails").value.trim();const {error}=await client.rpc("wowkat_request_withdrawal",{p_amount:Number($("withdrawAmount").value),p_method:$("withdrawMethod").value,p_details:{details}});if(error)throw error;$("withdrawForm").reset();$("withdrawMessage").textContent="Withdrawal request submitted for admin review.";await loadSellerOperations(client,user.id);}catch(e){$("withdrawMessage").textContent=e.message||"Withdrawal request failed.";}finally{button.disabled=false;}
});

async function loadAdminOperations(client){
 const [orders,returns,withdrawals]=await Promise.all([
  client.from("orders").select("id,status,payment_status,total,shipping_name,shipping_phone,created_at").order("created_at",{ascending:false}).limit(60),
  client.from("returns").select("id,order_id,reason,status,created_at").eq("status","requested").order("created_at",{ascending:true}),
  client.from("withdrawal_requests").select("id,seller_id,amount,payout_method,payout_details,status,created_at").eq("status","pending").order("created_at",{ascending:true})
 ]);
 const ob=$("adminOrders"),rb=$("adminReturns"),wb=$("adminWithdrawals");
 if(ob)ob.innerHTML=orders.error?'<p class="dash-error">'+safeText(orders.error.message)+'</p>':(orders.data||[]).length?orders.data.map(o=>'<article class="dash-item"><div><b>Order '+safeText(o.id.slice(0,8))+' · '+safeText(o.status)+'</b><small>'+safeText(o.shipping_name)+' · '+safeText(o.shipping_phone)+'<br>Payment '+safeText(o.payment_status)+' · '+money(Number(o.total))+'</small></div><div class="dash-actions">'+(o.status==='shipped'?'<button data-admin-order="'+safeText(o.id)+'" data-order-action="delivered">Mark delivered</button>':'')+(o.status==='placed'||o.status==='confirmed'?'<button data-admin-order="'+safeText(o.id)+'" data-order-action="cancelled">Cancel order</button>':'')+'</div></article>').join(""):'<p class="dash-muted">No orders yet.</p>';
 ob?.querySelectorAll("[data-admin-order]").forEach(btn=>btn.onclick=async()=>{const action=btn.dataset.orderAction;if(action==="cancelled"&&!confirm("Cancel this order? This does not automatically refund any payment."))return;btn.disabled=true;try{const {error}=await client.rpc("wowkat_admin_update_order",{p_order_id:btn.dataset.adminOrder,p_status:action});if(error)throw error;toast("Order status updated: "+action);await loadAdminOperations(client);}catch(e){toast(e.message||"Order update failed");btn.disabled=false;}});
 if(rb)rb.innerHTML=returns.error?'<p class="dash-error">'+safeText(returns.error.message)+'</p>':(returns.data||[]).length?returns.data.map(r=>'<article class="dash-item"><div><b>Return '+safeText(r.id.slice(0,8))+'</b><small>Order '+safeText(r.order_id.slice(0,8))+' · '+safeText(r.reason)+'</small></div><div class="dash-actions"><button data-return-review="'+r.id+'" data-decision="approved">Approve</button><button data-return-review="'+r.id+'" data-decision="rejected">Reject</button></div></article>').join(""):'<p class="dash-muted">No return requests awaiting review.</p>';
 if(wb)wb.innerHTML=withdrawals.error?'<p class="dash-error">'+safeText(withdrawals.error.message)+'</p>':(withdrawals.data||[]).length?withdrawals.data.map(w=>'<article class="dash-item"><div><b>₹'+Number(w.amount).toLocaleString("en-IN")+' · '+safeText(w.payout_method)+'</b><small>Seller '+safeText(w.seller_id.slice(0,8))+' · '+safeText(w.payout_details?.details||"")+'</small></div><div class="dash-actions"><button data-withdraw-review="'+w.id+'" data-decision="paid">Mark paid</button><button data-withdraw-review="'+w.id+'" data-decision="rejected">Reject</button></div></article>').join(""):'<p class="dash-muted">No pending withdrawals.</p>';
 rb?.querySelectorAll("[data-return-review]").forEach(btn=>btn.onclick=async()=>{btn.disabled=true;try{const {error}=await client.rpc("wowkat_admin_review_return",{p_return_id:btn.dataset.returnReview,p_decision:btn.dataset.decision});if(error)throw error;toast("Return "+btn.dataset.decision);await loadAdminOperations(client);}catch(e){toast(e.message||"Review failed");btn.disabled=false;}});
 wb?.querySelectorAll("[data-withdraw-review]").forEach(btn=>btn.onclick=async()=>{if(btn.dataset.decision==="paid"&&!confirm("Confirm that this payout has actually been sent?"))return;btn.disabled=true;try{const {error}=await client.rpc("wowkat_admin_review_withdrawal",{p_withdrawal_id:btn.dataset.withdrawReview,p_decision:btn.dataset.decision});if(error)throw error;toast("Withdrawal "+btn.dataset.decision);await loadAdminOperations(client);}catch(e){toast(e.message||"Review failed");btn.disabled=false;}});
}
