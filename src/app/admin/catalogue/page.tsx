"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase";

const ADMIN_EMAIL = "dechemi.anis@gmail.com";
type Product = {
  id: string; name: string; description: string; category: "Classique" | "Gourmande" | "Premium";
  price: number; weight: number; image: string; featured: boolean; stock: number | null; active: boolean;
};
const empty: Omit<Product, "id"> = {
  name: "", description: "", category: "Classique", price: 450, weight: 250,
  image: "/images/produits/fraise.jpg", featured: false, stock: null, active: true,
};

export default function CatalogueAdminPage() {
  const [supabase] = useState(() => getSupabase());
  const [authorized, setAuthorized] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState<Omit<Product, "id">>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: e } = await supabase.from("products").select("*").order("name");
    if (e) setError("Catalogue indisponible : " + e.message);
    else setProducts((data ?? []) as Product[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const ok = data.session?.user.email === ADMIN_EMAIL;
      setAuthorized(ok);
      if (ok) void load(); else setLoading(false);
    });
  }, [supabase, load]);

  function reset() { setForm(empty); setEditing(null); }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const values = { ...form, stock: form.stock === null ? null : Math.max(0, Number(form.stock)) };
    const result = editing
      ? await supabase.from("products").update({ ...values, updated_at: new Date().toISOString() }).eq("id", editing)
      : await supabase.from("products").insert({ ...values, id: crypto.randomUUID() });
    if (result.error) setError("Enregistrement impossible : " + result.error.message);
    else { setNotice(editing ? "Produit modifié." : "Produit ajouté au catalogue."); reset(); await load(); }
    setSaving(false);
  }
  function edit(p: Product) {
    setEditing(p.id);
    const { id, ...values } = p;
    setForm(values);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function toggleActive(p: Product) {
    const { error: e } = await supabase.from("products").update({ active: !p.active }).eq("id", p.id);
    if (e) setError(e.message); else { setNotice(p.active ? "Produit masqué du site." : "Produit visible sur le site."); await load(); }
  }
  async function remove(p: Product) {
    if (!window.confirm("Supprimer définitivement « " + p.name + " » ?")) return;
    const { error: e } = await supabase.from("products").delete().eq("id", p.id);
    if (e) setError(e.message); else { setNotice("Produit supprimé."); await load(); }
  }

  if (!authorized) return <main className="min-h-screen bg-[#f8f5ed] p-8 text-[#183c2e]"><p>Connecte-toi d’abord à l’administration.</p><Link className="underline" href="/admin">Retour aux commandes</Link></main>;

  return <main className="min-h-screen bg-[#f8f5ed] px-4 py-8 text-[#183c2e] sm:px-8">
    <div className="mx-auto max-w-6xl">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm uppercase tracking-widest text-[#987b45]">Maison Fairouz</p><h1 className="mt-2 font-serif text-3xl">Catalogue & Stock</h1></div>
        <Link href="/admin" className="rounded-full border border-[#183c2e] px-4 py-2">← Commandes</Link>
      </header>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-green-800">{notice}</p>}
      <form onSubmit={save} className="mb-8 grid gap-4 rounded-2xl bg-white p-5 shadow-sm sm:grid-cols-2">
        <h2 className="sm:col-span-2 text-xl font-semibold">{editing ? "Modifier le produit" : "Ajouter un produit"}</h2>
        <label className="text-sm">Nom du produit<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="mt-1 w-full rounded-lg border p-3" /></label>
        <label className="text-sm">Catégorie<select value={form.category} onChange={e=>setForm({...form,category:e.target.value as Product["category"]})} className="mt-1 w-full rounded-lg border p-3"><option>Classique</option><option>Gourmande</option><option>Premium</option></select></label>
        <label className="text-sm">Prix (DA)<input required type="number" min="0" value={form.price} onChange={e=>setForm({...form,price:Number(e.target.value)})} className="mt-1 w-full rounded-lg border p-3" /></label>
        <label className="text-sm">Poids (g)<input required type="number" min="1" value={form.weight} onChange={e=>setForm({...form,weight:Number(e.target.value)})} className="mt-1 w-full rounded-lg border p-3" /></label>
        <label className="text-sm sm:col-span-2">Description<textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})} className="mt-1 w-full rounded-lg border p-3" rows={2}/></label>
        <label className="text-sm sm:col-span-2">Adresse de la photo (URL ou chemin /images/...)<input required value={form.image} onChange={e=>setForm({...form,image:e.target.value})} className="mt-1 w-full rounded-lg border p-3" /></label>
        <label className="text-sm">Quantité en stock<input type="number" min="0" placeholder="Laisser vide = stock non suivi" value={form.stock ?? ""} onChange={e=>setForm({...form,stock:e.target.value===""?null:Number(e.target.value)})} className="mt-1 w-full rounded-lg border p-3" /></label>
        <div className="flex flex-wrap items-center gap-5 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={form.featured} onChange={e=>setForm({...form,featured:e.target.checked})}/> Produit vedette</label><label className="flex items-center gap-2"><input type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked})}/> Visible sur le site</label></div>
        <div className="flex flex-wrap gap-3 sm:col-span-2"><button disabled={saving} className="rounded-full bg-[#183c2e] px-6 py-3 font-semibold text-white">{saving ? "Enregistrement…" : editing ? "Enregistrer les modifications" : "Ajouter le produit"}</button>{editing && <button type="button" onClick={reset} className="rounded-full border px-6 py-3">Annuler</button>}</div>
      </form>
      <section className="space-y-3"><h2 className="text-xl font-semibold">Produits ({products.length})</h2>
        {loading ? <p>Chargement…</p> : products.map(p=><article key={p.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4">
          <div className="min-w-0"><h3 className="font-semibold">{p.name}</h3><p className="text-sm text-gray-600">{p.price.toLocaleString("fr-DZ")} DA · {p.weight} g · {p.stock === null ? "Stock non suivi" : p.stock === 0 ? "Rupture de stock" : p.stock + " en stock"} · {p.active ? "Visible" : "Masqué"}</p></div>
          <div className="flex flex-wrap gap-2"><button onClick={()=>edit(p)} className="rounded-full border px-3 py-2 text-sm">Modifier</button><button onClick={()=>void toggleActive(p)} className="rounded-full border px-3 py-2 text-sm">{p.active ? "Masquer" : "Afficher"}</button><button onClick={()=>void remove(p)} className="rounded-full border border-red-200 px-3 py-2 text-sm text-red-700">Supprimer</button></div>
        </article>)}
      </section>
    </div>
  </main>;
}
