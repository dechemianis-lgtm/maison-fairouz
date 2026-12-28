"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase";

const ADMIN_EMAIL = "dechemi.anis@gmail.com";
type Rate = { id:string; wilaya:string; home_fee:number; office_fee:number; active:boolean };
type Promotion = { id:string; name:string; product_id:string|null; discount_type:"percent"|"fixed"; discount_value:number; starts_at:string|null; ends_at:string|null; active:boolean };
type Coupon = { id:string; code:string; discount_type:"percent"|"fixed"; discount_value:number; min_subtotal:number; usage_limit:number|null; used_count:number; active:boolean };
type Product = { id:string; name:string };
export default function CommerceAdminPage() {
 const [supabase]=useState(()=>getSupabase());
 const [authorized,setAuthorized]=useState(false);
 const [rates,setRates]=useState<Rate[]>([]);
 const [promos,setPromos]=useState<Promotion[]>([]);
 const [coupons,setCoupons]=useState<Coupon[]>([]);
 const [products,setProducts]=useState<Product[]>([]);
 const [wilaya,setWilaya]=useState(""); const [home,setHome]=useState("0"); const [office,setOffice]=useState("0");
 const [promoName,setPromoName]=useState(""); const [promoProduct,setPromoProduct]=useState(""); const [promoType,setPromoType]=useState<"percent"|"fixed">("percent"); const [promoValue,setPromoValue]=useState("10");
 const [couponCode,setCouponCode]=useState(""); const [couponType,setCouponType]=useState<"percent"|"fixed">("percent"); const [couponValue,setCouponValue]=useState("10"); const [couponMin,setCouponMin]=useState("0");
 const [error,setError]=useState(""); const [notice,setNotice]=useState("");
 const load=useCallback(async()=>{
  const [a,b,c,d]=await Promise.all([
   supabase.from("shipping_rates").select("*").order("wilaya"),
   supabase.from("promotions").select("*").order("created_at",{ascending:false}),
   supabase.from("coupons").select("*").order("created_at",{ascending:false}),
   supabase.from("products").select("id,name").order("name")
  ]);
  if(a.error||b.error||c.error||d.error){setError("Certaines données ne sont pas encore disponibles. Vérifie que le script commerce.sql a été exécuté.");return;}
  setRates((a.data??[]) as Rate[]);setPromos((b.data??[]) as Promotion[]);setCoupons((c.data??[]) as Coupon[]);setProducts((d.data??[]) as Product[]);
 },[supabase]);
 useEffect(()=>{supabase.auth.getSession().then(({data})=>{const ok=data.session?.user.email===ADMIN_EMAIL;setAuthorized(ok);if(ok)void load();});},[supabase,load]);
 async function saveRate(e:React.FormEvent){e.preventDefault();setError("");setNotice("");const {error:e2}=await supabase.from("shipping_rates").upsert({wilaya:wilaya.trim(),home_fee:Number(home),office_fee:Number(office),active:true,updated_at:new Date().toISOString()},{onConflict:"wilaya"});if(e2)setError(e2.message);else{setNotice("Tarif de livraison enregistré.");setWilaya("");setHome("0");setOffice("0");await load();}}
 async function savePromo(e:React.FormEvent){e.preventDefault();setError("");const {error:e2}=await supabase.from("promotions").insert({name:promoName,product_id:promoProduct||null,discount_type:promoType,discount_value:Number(promoValue),active:true});if(e2)setError(e2.message);else{setNotice("Promotion créée.");setPromoName("");setPromoValue("10");await load();}}
 async function saveCoupon(e:React.FormEvent){e.preventDefault();setError("");const {error:e2}=await supabase.from("coupons").insert({code:couponCode.trim().toUpperCase(),discount_type:couponType,discount_value:Number(couponValue),min_subtotal:Number(couponMin),active:true});if(e2)setError(e2.message);else{setNotice("Code promo créé.");setCouponCode("");await load();}}
 async function flip(table:"shipping_rates"|"promotions"|"coupons",item:{id:string;active:boolean}){const {error:e}=await supabase.from(table).update({active:!item.active}).eq("id",item.id);if(e)setError(e.message);else await load();}
 if(!authorized)return <main className="min-h-screen bg-[#f8f5ed] p-8 text-[#183c2e]">Connecte-toi à l’administration. <Link href="/admin" className="underline">Retour</Link></main>;
 return <main className="min-h-screen bg-[#f8f5ed] px-4 py-8 text-[#183c2e] sm:px-8"><div className="mx-auto max-w-6xl">
 <header className="mb-8 flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm uppercase tracking-widest text-[#987b45]">Maison Fairouz</p><h1 className="mt-2 font-serif text-3xl">Promotions & Livraison</h1></div><Link href="/admin" className="rounded-full border px-4 py-2">← Administration</Link></header>
 {error&&<p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}{notice&&<p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-green-800">{notice}</p>}
 <section className="mb-8 rounded-2xl bg-white p-5"><h2 className="mb-4 text-xl font-semibold">Tarifs de livraison par wilaya</h2><form onSubmit={saveRate} className="grid gap-3 sm:grid-cols-4"><input required placeholder="Nom de la wilaya" value={wilaya} onChange={e=>setWilaya(e.target.value)} className="rounded-lg border p-3"/><input required type="number" min="0" value={home} onChange={e=>setHome(e.target.value)} placeholder="Domicile (DA)" className="rounded-lg border p-3"/><input required type="number" min="0" value={office} onChange={e=>setOffice(e.target.value)} placeholder="Bureau (DA)" className="rounded-lg border p-3"/><button className="rounded-full bg-[#183c2e] px-4 py-3 text-white">Enregistrer le tarif</button></form><p className="mt-2 text-xs text-gray-500">Pour modifier un tarif, saisis le même nom de wilaya avec les nouveaux montants.</p><div className="mt-5 space-y-2">{rates.map(r=><div key={r.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#f8f5ed] p-3 text-sm"><span className="font-semibold">{r.wilaya}</span><span>Domicile : {r.home_fee} DA · Bureau : {r.office_fee} DA</span><button onClick={()=>void flip("shipping_rates",r)} className="underline">{r.active?"Désactiver":"Activer"}</button></div>)}</div></section>
 <section className="mb-8 rounded-2xl bg-white p-5"><h2 className="mb-4 text-xl font-semibold">Créer une promotion</h2><form onSubmit={savePromo} className="grid gap-3 sm:grid-cols-2"><input required placeholder="Nom de la promotion" value={promoName} onChange={e=>setPromoName(e.target.value)} className="rounded-lg border p-3"/><select value={promoProduct} onChange={e=>setPromoProduct(e.target.value)} className="rounded-lg border p-3"><option value="">Toute la boutique</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select value={promoType} onChange={e=>setPromoType(e.target.value as "percent"|"fixed")} className="rounded-lg border p-3"><option value="percent">Pourcentage (%)</option><option value="fixed">Réduction fixe (DA)</option></select><input required type="number" min="1" value={promoValue} onChange={e=>setPromoValue(e.target.value)} className="rounded-lg border p-3"/><button className="rounded-full bg-[#183c2e] px-4 py-3 text-white sm:col-span-2">Créer la promotion</button></form><div className="mt-5 space-y-2">{promos.map(p=><div key={p.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#f8f5ed] p-3 text-sm"><span>{p.name} · {p.discount_type==="percent"?p.discount_value+"%":p.discount_value+" DA"} · {p.product_id?products.find(x=>x.id===p.product_id)?.name??"Produit":"Toute la boutique"}</span><button onClick={()=>void flip("promotions",p)} className="underline">{p.active?"Désactiver":"Activer"}</button></div>)}</div></section>
 <section className="rounded-2xl bg-white p-5"><h2 className="mb-4 text-xl font-semibold">Codes promo</h2><form onSubmit={saveCoupon} className="grid gap-3 sm:grid-cols-2"><input required placeholder="Ex. FAIROUZ10" value={couponCode} onChange={e=>setCouponCode(e.target.value)} className="rounded-lg border p-3"/><select value={couponType} onChange={e=>setCouponType(e.target.value as "percent"|"fixed")} className="rounded-lg border p-3"><option value="percent">Pourcentage (%)</option><option value="fixed">Réduction fixe (DA)</option></select><input required type="number" min="1" value={couponValue} onChange={e=>setCouponValue(e.target.value)} placeholder="Réduction" className="rounded-lg border p-3"/><input type="number" min="0" value={couponMin} onChange={e=>setCouponMin(e.target.value)} placeholder="Minimum de commande (DA)" className="rounded-lg border p-3"/><button className="rounded-full bg-[#183c2e] px-4 py-3 text-white sm:col-span-2">Créer le code promo</button></form><div className="mt-5 space-y-2">{coupons.map(c=><div key={c.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#f8f5ed] p-3 text-sm"><span className="font-semibold">{c.code} · {c.discount_type==="percent"?c.discount_value+"%":c.discount_value+" DA"} · minimum {c.min_subtotal} DA · utilisé {c.used_count} fois</span><button onClick={()=>void flip("coupons",c)} className="underline">{c.active?"Désactiver":"Activer"}</button></div>)}</div></section>
 </div></main>;
}
