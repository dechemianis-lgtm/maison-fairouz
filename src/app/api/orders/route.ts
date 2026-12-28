import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

type Payload = {
  firstName?: unknown; lastName?: unknown; phone?: unknown; wilaya?: unknown;
  commune?: unknown; address?: unknown; delivery?: unknown; items?: unknown; couponCode?: unknown;
};
type CartLine = { product?: { id?: unknown }; quantity?: unknown };
function clean(value: unknown, max: number) { return typeof value === "string" ? value.trim().slice(0,max) : ""; }
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] ?? c));
}
export async function POST(request: Request) {
 try {
  const p=(await request.json()) as Payload;
  const firstName=clean(p.firstName,100), lastName=clean(p.lastName,100), phone=clean(p.phone,40);
  const wilaya=clean(p.wilaya,100), commune=clean(p.commune,100), address=clean(p.address,500);
  const delivery=p.delivery==="bureau"?"bureau":"domicile";
  const couponCode=clean(p.couponCode,40).toUpperCase();
  if(!firstName||!lastName||!phone||!wilaya||!commune||!address||!Array.isArray(p.items)||p.items.length===0||p.items.length>50)
   return NextResponse.json({success:false,error:"Informations de commande invalides."},{status:400});
  const lines=p.items as CartLine[];
  if(lines.some(x=>typeof x.product?.id!=="string"||!Number.isInteger(x.quantity)||Number(x.quantity)<1||Number(x.quantity)>50))
   return NextResponse.json({success:false,error:"Quantités invalides."},{status:400});
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!key) return NextResponse.json({success:false},{status:500});
  const db=createClient(url,key);
  const ids=[...new Set(lines.map(x=>String(x.product!.id)))];
  const [{data:products,error:productError},{data:rates,error:rateError},{data:promos,error:promoError}]=await Promise.all([
   db.from("products").select("id,name,description,category,price,weight,image,stock,active").in("id",ids),
   db.from("shipping_rates").select("wilaya,home_fee,office_fee,active").eq("active",true),
   db.from("promotions").select("product_id,discount_type,discount_value,starts_at,ends_at,active").eq("active",true)
  ]);
  if(productError||rateError||promoError){console.error("Order pricing lookup failed",productError,rateError,promoError);return NextResponse.json({success:false,error:"Tarifs momentanément indisponibles."},{status:503});}
  if(!products||products.length!==ids.length) return NextResponse.json({success:false,error:"Un produit du panier n'est plus disponible."},{status:400});
  const now=Date.now();
  const normalized=lines.map(line=>{
   const product=products.find(x=>x.id===line.product!.id);
   if(!product||!product.active) throw new Error("PRODUCT_UNAVAILABLE");
   const qty=Number(line.quantity);
   if(product.stock!==null&&product.stock<qty) throw new Error("STOCK_INSUFFICIENT:"+product.name);
   const eligible=(promos??[]).filter(x=>x.active&&(x.product_id===null||x.product_id===product.id)&&(!x.starts_at||new Date(x.starts_at).getTime()<=now)&&(!x.ends_at||new Date(x.ends_at).getTime()>=now));
   const discountPerUnit=eligible.reduce((best,x)=>Math.max(best,x.discount_type==="percent"?Math.floor(product.price*Math.min(x.discount_value,100)/100):Math.min(x.discount_value,product.price)),0);
   return {id:product.id,name:product.name,price:product.price,quantity:qty,unit_discount:discountPerUnit,line_total:(product.price-discountPerUnit)*qty};
  });
  const subtotal=normalized.reduce((s,x)=>s+x.price*x.quantity,0);
  const promoDiscount=normalized.reduce((s,x)=>s+x.unit_discount*x.quantity,0);
  let couponDiscount=0;
  if(couponCode){
   const {data:couponResult,error:couponError}=await db.rpc("get_coupon_discount",{code_input:couponCode,subtotal_input:subtotal-promoDiscount});
   if(couponError){console.error("Coupon validation failed:",couponError);return NextResponse.json({success:false,error:"Impossible de vérifier ce code promo."},{status:503});}
   if(couponResult===null||couponResult===undefined)return NextResponse.json({success:false,error:"Code promo invalide ou expiré."},{status:400});
   couponDiscount=Number(couponResult)||0;
  }
  const discount=promoDiscount+couponDiscount;
  const rate=(rates??[]).find(x=>x.wilaya.trim().toLocaleLowerCase("fr")===wilaya.trim().toLocaleLowerCase("fr"));
  if(!rate) return NextResponse.json({success:false,error:"Les frais de livraison de cette wilaya ne sont pas encore configurés. Contactez-nous."},{status:400});
  const shippingCost=delivery==="bureau"?rate.office_fee:rate.home_fee;
  const total=subtotal-discount+shippingCost;
  const orderId=crypto.randomUUID(), createdAt=new Date().toISOString();
  const customerKey=phone.replace(/\D/g,"");
  const items=normalized.map(x=>({productId:x.id,name:x.name,unitPrice:x.price,quantity:x.quantity,discountPerUnit:x.unit_discount,lineTotal:x.line_total}));
  const {data:createdOrderId,error:insertError}=await db.rpc("create_order_with_stock",{
   order_data:{
    id:orderId,first_name:firstName,last_name:lastName,phone,wilaya,commune,address,delivery,items,
    subtotal,shipping_cost:shippingCost,discount,coupon_code:couponCode||null,customer_key:customerKey,total,
    payment:"Paiement à la livraison"
   },
   inventory_items:normalized.map(x=>({productId:x.id,quantity:x.quantity})),
   coupon_code_input:couponCode||null,
   coupon_subtotal_input:subtotal-promoDiscount
  });
  if(insertError){console.error("Atomic order creation failed:",insertError);const msg=insertError.message??"";if(msg.includes("STOCK_INSUFFICIENT")||msg.includes("PRODUCT_UNAVAILABLE"))return NextResponse.json({success:false,error:"Un produit vient de changer ou n'est plus disponible. Vérifiez votre panier."},{status:409});if(msg.includes("COUPON_INVALID")||msg.includes("COUPON_LIMIT"))return NextResponse.json({success:false,error:"Code promo invalide, expiré ou déjà utilisé au maximum."},{status:400});return NextResponse.json({success:false,error:"Impossible d'enregistrer la commande."},{status:500});}
  let notificationSent=false;
  const resendKey=process.env.RESEND_API_KEY, emailFrom=process.env.EMAIL_FROM;
  if(resendKey&&emailFrom){
   const summary=normalized.map(x=>`- ${x.name} × ${x.quantity} : ${x.line_total} DA`).join("\n");
   const text=["Nouvelle commande Maison Fairouz",`Commande : ${orderId}`,`Client : ${firstName} ${lastName}`,`Téléphone : ${phone}`,`Adresse : ${address}, ${commune}, ${wilaya}`,`Livraison : ${delivery==="bureau"?"Bureau":"Domicile"}`,summary,`Sous-total : ${subtotal} DA`,`Promotions et code promo : -${discount} DA`,`Livraison : ${shippingCost} DA`,`TOTAL : ${total} DA`,"", "Administration : https://maison-fairouz.com/admin"].join("\n");
   const html=`<h1>Nouvelle commande Maison Fairouz</h1><p>Commande : ${escapeHtml(orderId)}</p><p>Client : ${escapeHtml(firstName)} ${escapeHtml(lastName)} — ${escapeHtml(phone)}</p><p>Adresse : ${escapeHtml(address)}, ${escapeHtml(commune)}, ${escapeHtml(wilaya)}</p><pre>${escapeHtml(summary)}</pre><p>Sous-total : ${subtotal} DA<br>Promotions : -${discount} DA<br>Livraison : ${shippingCost} DA<br><strong>Total : ${total} DA</strong></p><a href="https://maison-fairouz.com/admin">Administration</a>`;
   try{const resp=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${resendKey}`,"Content-Type":"application/json","Idempotency-Key":`maison-fairouz-order-${orderId}`},body:JSON.stringify({from:emailFrom,to:["dechemi.anis@gmail.com"],subject:`Nouvelle commande Maison Fairouz — ${firstName} ${lastName}`,text,html})});notificationSent=resp.ok;if(!resp.ok)console.error("Resend failed:",await resp.text());}catch(e){console.error("Resend request failed:",e);}
  }
  return NextResponse.json({success:true,notificationSent,orderId,subtotal,discount,shippingCost,total});
 } catch(error) {
  const message=error instanceof Error?error.message:"Unknown error";
  if(message==="PRODUCT_UNAVAILABLE") return NextResponse.json({success:false,error:"Un produit n'est plus disponible."},{status:409});
  if(message.startsWith("STOCK_INSUFFICIENT:")) return NextResponse.json({success:false,error:"Stock insuffisant pour "+message.split(":")[1]+"."},{status:409});
  console.error("Order API error:",error);return NextResponse.json({success:false},{status:500});
 }
}
