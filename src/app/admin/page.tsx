"use client";

import Link from "next/link";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

type ProductAlert = { id: string; name: string; stock: number | null; active: boolean };

type Order = {
  id: string;
  created_at: string;
  first_name: string;
  last_name: string;
  phone: string;
  wilaya: string;
  commune: string;
  address: string;
  delivery: string;
  items: unknown;
  total: number;
  payment: string;
  status: string;
};

const ADMIN_EMAIL = "dechemi.anis@gmail.com";
const STATUSES = ["Nouvelle", "Confirmée", "En préparation", "Expédiée", "Livrée", "Annulée"];

function printReceipt(order: Order) {
  const popup = window.open("", "_blank", "width=800,height=700");
  if (!popup) return;
  const esc = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch] ?? ch));
  const items = Array.isArray(order.items) ? order.items : [];
  const rows = items.map((item) => {
    const line = item as Record<string, unknown>;
    return "<tr><td>"+esc(line.name ?? line.productId ?? "Article")+"</td><td>"+esc(line.quantity ?? 1)+"</td><td>"+esc(line.unitPrice ?? "")+" DA</td><td>"+esc(line.lineTotal ?? "")+" DA</td></tr>";
  }).join("");
  popup.document.write("<!doctype html><html lang='fr'><head><meta charset='utf-8'><title>Reçu Maison Fairouz</title><style>body{font-family:Arial,sans-serif;color:#183c2e;padding:36px}h1{font-family:Georgia,serif}table{width:100%;border-collapse:collapse;margin-top:24px}td,th{border-bottom:1px solid #ddd;padding:10px;text-align:left}.total{text-align:right;font-size:20px;font-weight:bold;margin-top:24px}.muted{color:#666}</style></head><body><h1>MAISON FAIROUZ</h1><p class='muted'>Reçu de commande</p><p><strong>Commande :</strong> "+esc(order.id)+"<br><strong>Date :</strong> "+esc(new Date(order.created_at).toLocaleString("fr-FR"))+"</p><h2>Client</h2><p>"+esc(order.first_name)+" "+esc(order.last_name)+"<br>"+esc(order.phone)+"<br>"+esc(order.address)+", "+esc(order.commune)+", "+esc(order.wilaya)+"</p><table><thead><tr><th>Article</th><th>Qté</th><th>Prix</th><th>Total</th></tr></thead><tbody>"+rows+"</tbody></table><p class='total'>Total payé à la livraison : "+esc(order.total)+" DA</p><p class='muted'>Paiement à la livraison · Maison Fairouz</p><script>window.onload=()=>window.print()</script></body></html>");
  popup.document.close();
}

export default function AdminPage() {
  const [supabase] = useState(() => getSupabase());
  const [email, setEmail] = useState(ADMIN_EMAIL);
  const [password, setPassword] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [stockAlerts, setStockAlerts] = useState<ProductAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    const [ordersResult, productsResult] = await Promise.all([
      supabase.from("orders").select("*").order("created_at", { ascending: false }),
      supabase.from("products").select("id,name,stock,active").eq("active", true),
    ]);
    if (ordersResult.error) setError("Impossible de charger les commandes : " + ordersResult.error.message);
    else setOrders((ordersResult.data ?? []) as Order[]);
    if (!productsResult.error) setStockAlerts(((productsResult.data ?? []) as ProductAlert[]).filter((p) => p.stock !== null && p.stock <= 3));
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const currentEmail = data.session?.user.email ?? null;
      setUserEmail(currentEmail);
      setLoading(false);
      if (currentEmail === ADMIN_EMAIL) void loadOrders();
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentEmail = session?.user.email ?? null;
      setUserEmail(currentEmail);
      if (currentEmail === ADMIN_EMAIL) void loadOrders();
      else setOrders([]);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [supabase, loadOrders]);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (email.trim().toLowerCase() !== ADMIN_EMAIL) {
      setError("Cette adresse n'est pas autorisée.");
      return;
    }
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (authError) setError("Connexion refusée. Vérifie ton adresse et ton mot de passe.");
    else setPassword("");
  }

  async function signOut() {
    await supabase.auth.signOut();
    setOrders([]);
    setUserEmail(null);
  }

  async function changeStatus(id: string, status: string) {
    setBusyId(id);
    setError("");
    setNotice("");
    const { error: updateError } = await supabase.from("orders").update({ status }).eq("id", id);
    if (updateError) setError("Modification impossible : " + updateError.message);
    else {
      setOrders((current) => current.map((order) => order.id === id ? { ...order, status } : order));
      setNotice("Statut de la commande mis à jour.");
    }
    setBusyId(null);
  }

  if (userEmail !== ADMIN_EMAIL) {
    return (
      <main className="min-h-screen bg-[#f8f5ed] px-5 py-16 text-[#183c2e]">
        <section className="mx-auto max-w-md rounded-3xl bg-white p-8 shadow-sm">
          <p className="text-sm uppercase tracking-[0.2em] text-[#987b45]">Maison Fairouz</p>
          <h1 className="mt-3 font-serif text-3xl">Espace administration</h1>
          <p className="mt-3 text-sm text-gray-600">Connexion réservée à l’administratrice autorisée.</p>
          <form onSubmit={signIn} className="mt-8 space-y-4">
            <label className="block text-sm font-medium">Adresse e-mail
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-gray-200 p-3" autoComplete="username" />
            </label>
            <label className="block text-sm font-medium">Mot de passe
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-gray-200 p-3" autoComplete="current-password" />
            </label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button className="w-full rounded-full bg-[#183c2e] px-5 py-3 font-semibold text-white">Se connecter</button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f8f5ed] px-4 py-10 text-[#183c2e] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-[#987b45]">Maison Fairouz</p>
            <h1 className="mt-2 font-serif text-3xl">Gestion des commandes</h1>
            <p className="mt-2 text-sm text-gray-600">{userEmail}</p>
          </div>
          <div className="flex gap-2">
            <Link href="/admin/catalogue" className="rounded-full bg-[#a17c3e] px-4 py-2 text-white">Catalogue & Stock</Link>
            <Link href="/admin/commerce" className="rounded-full border border-[#183c2e] px-4 py-2">Promotions & Livraison</Link>
            <Link href="/admin/clients" className="rounded-full border border-[#183c2e] px-4 py-2">Clients</Link>
            <button onClick={() => void loadOrders()} className="rounded-full border border-[#183c2e] px-4 py-2">Actualiser</button>
            <button onClick={() => void signOut()} className="rounded-full bg-[#183c2e] px-4 py-2 text-white">Déconnexion</button>
          </div>
        </header>
        <div className="mt-8 flex flex-wrap gap-3">
          <div className="rounded-2xl bg-white px-5 py-4"><p className="text-sm text-gray-500">Total commandes</p><p className="mt-1 text-2xl font-semibold">{orders.length}</p></div>
          <div className="rounded-2xl bg-white px-5 py-4"><p className="text-sm text-gray-500">Nouvelles</p><p className="mt-1 text-2xl font-semibold">{orders.filter((o) => o.status === "Nouvelle").length}</p></div>
          <div className="rounded-2xl bg-white px-5 py-4"><p className="text-sm text-gray-500">Chiffre d’affaires</p><p className="mt-1 text-2xl font-semibold">{new Intl.NumberFormat("fr-DZ").format(orders.filter((o) => o.status !== "Annulée").reduce((sum,o)=>sum+Number(o.total),0))} DA</p></div>
          <div className="rounded-2xl bg-white px-5 py-4"><p className="text-sm text-gray-500">Clients</p><p className="mt-1 text-2xl font-semibold">{new Set(orders.map(o=>o.phone)).size}</p></div>
        </div>
        {stockAlerts.length > 0 && <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5"><h2 className="font-semibold text-amber-900">Alertes de stock (3 unités ou moins)</h2><ul className="mt-2 list-inside list-disc text-sm text-amber-900">{stockAlerts.map(p=><li key={p.id}>{p.name} : {p.stock === 0 ? "rupture" : p.stock + " restant(s)"}</li>)}</ul></section>}
        {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="mt-5 rounded-xl bg-green-50 p-4 text-sm text-green-800">{notice}</p>}
        {loading ? <p className="mt-8">Chargement des commandes…</p> : orders.length === 0 ? <p className="mt-8 rounded-2xl bg-white p-8">Aucune commande pour le moment.</p> : (
          <div className="mt-8 space-y-5">
            {orders.map((order) => (
              <article key={order.id} className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div><p className="text-xs text-gray-500">Commande du {new Date(order.created_at).toLocaleString("fr-FR")}</p><h2 className="mt-1 text-xl font-semibold">{order.first_name} {order.last_name}</h2><p className="mt-1">{order.phone}</p></div>
                  <div className="text-right"><p className="text-xl font-semibold">{new Intl.NumberFormat("fr-DZ").format(Number(order.total))} DA</p><p className="text-sm text-gray-500">{order.payment}</p></div>
                </div>
                <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                  <p><strong>Adresse :</strong> {order.address}, {order.commune}, {order.wilaya}</p>
                  <p><strong>Livraison :</strong> {order.delivery === "domicile" ? "À domicile" : "Bureau du transporteur"}</p>
                </div>
                <div className="mt-4 rounded-xl bg-[#f8f5ed] p-4"><p className="font-semibold">Articles commandés</p><pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-xs">{JSON.stringify(order.items, null, 2)}</pre><button onClick={() => printReceipt(order)} className="mt-3 rounded-full border border-[#183c2e] px-4 py-2 text-sm">Imprimer le reçu / PDF</button></div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <label className="text-sm font-semibold" htmlFor={order.id}>Statut</label>
                  <select id={order.id} value={order.status} disabled={busyId === order.id} onChange={(e) => void changeStatus(order.id, e.target.value)} className="rounded-xl border border-gray-200 bg-white p-2 text-sm">
                    {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                  {busyId === order.id && <span className="text-xs text-gray-500">Enregistrement…</span>}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
