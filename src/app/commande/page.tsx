
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useCart } from "@/components/CartProvider";
import { getSupabase } from "@/lib/supabase";

export default function CheckoutPage() {
  const { items, totalPrice, clearCart } = useCart();
  const [supabase] = useState(() => getSupabase());
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    wilaya: "",
    commune: "",
    address: "",
    delivery: "domicile",
    couponCode: "",
  });

  const [shippingFee, setShippingFee] = useState<number | null>(null);
  const [shippingError, setShippingError] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMessage, setCouponMessage] = useState("");

  useEffect(() => {
    let active = true;
    if (!form.wilaya.trim()) { setShippingFee(null); setShippingError(""); return; }
    supabase.from("shipping_rates").select("wilaya,home_fee,office_fee").eq("active", true).then(({ data, error: queryError }) => {
      if (!active) return;
      if (queryError) { setShippingFee(null); setShippingError("Les tarifs de livraison ne sont pas encore chargés."); return; }
      const rate = (data ?? []).find((r) => r.wilaya.trim().toLocaleLowerCase("fr") === form.wilaya.trim().toLocaleLowerCase("fr"));
      if (!rate) { setShippingFee(null); setShippingError("Tarif non configuré pour cette wilaya. Contactez-nous."); }
      else { setShippingFee(form.delivery === "bureau" ? rate.office_fee : rate.home_fee); setShippingError(""); }
    });
    return () => { active = false; };
  }, [form.wilaya, form.delivery, supabase]);

  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const code = form.couponCode.trim().toUpperCase();
    if (!code) { setCouponDiscount(0); setCouponMessage(""); return; }
    supabase.rpc("get_coupon_discount", { code_input: code, subtotal_input: totalPrice }).then(({ data, error: couponError }) => {
      if (!active) return;
      if (couponError || data === null || data === undefined) { setCouponDiscount(0); setCouponMessage("Code promo invalide ou non applicable."); }
      else { setCouponDiscount(Number(data) || 0); setCouponMessage("Code promo appliqué."); }
    });
    return () => { active = false; };
  }, [form.couponCode, totalPrice, supabase]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (items.length === 0 || submitting) return;

    setSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          phone: form.phone,
          wilaya: form.wilaya,
          commune: form.commune,
          address: form.address,
          delivery: form.delivery,
          items,
          couponCode: form.couponCode,
          total: totalPrice,
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        console.error("Order submission failed:", result);
        setError("Impossible d'enregistrer votre commande. Veuillez réessayer.");
        return;
      }

      clearCart();
      setConfirmed(true);
    } catch (submitError) {
      console.error(submitError);
      setError(
        "La commande n'est pas encore configurée. Veuillez réessayer plus tard."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <main className="min-h-screen bg-[#f8f5ed] p-8 text-center text-[#183c2e]">
        <h1 className="mt-20 font-serif text-3xl">
          Merci pour votre commande !
        </h1>
        <p className="mt-5">
          Votre commande a bien été enregistrée.
        </p>
        <Link href="/" className="mt-8 inline-block underline">
          Retour à la boutique
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f8f5ed] px-5 py-12 text-[#183c2e]">
      <div className="mx-auto max-w-2xl">
        <Link href="/panier" className="underline">
          ← Retour au panier
        </Link>

        <h1 className="mt-8 font-serif text-3xl">
          Finaliser ma commande
        </h1>

        {items.length === 0 ? (
          <div className="mt-8 rounded-2xl bg-white p-6">
            Votre panier est vide.
            <Link href="/" className="ml-2 underline">
              Voir la boutique
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mt-8 space-y-5 rounded-2xl bg-white p-6"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <input
                required
                placeholder="Prénom"
                className="rounded-xl border p-3"
                value={form.firstName}
                onChange={(e) =>
                  setForm({ ...form, firstName: e.target.value })
                }
              />

              <input
                required
                placeholder="Nom"
                className="rounded-xl border p-3"
                value={form.lastName}
                onChange={(e) =>
                  setForm({ ...form, lastName: e.target.value })
                }
              />
            </div>

            <input
              required
              type="tel"
              placeholder="Numéro de téléphone"
              className="w-full rounded-xl border p-3"
              value={form.phone}
              onChange={(e) =>
                setForm({ ...form, phone: e.target.value })
              }
            />

            <input
              required
              placeholder="Wilaya"
              className="w-full rounded-xl border p-3"
              value={form.wilaya}
              onChange={(e) =>
                setForm({ ...form, wilaya: e.target.value })
              }
            />

            <input
              required
              placeholder="Commune"
              className="w-full rounded-xl border p-3"
              value={form.commune}
              onChange={(e) =>
                setForm({ ...form, commune: e.target.value })
              }
            />

            <textarea
              required
              placeholder="Adresse complète"
              className="w-full rounded-xl border p-3"
              value={form.address}
              onChange={(e) =>
                setForm({ ...form, address: e.target.value })
              }
            />

            <div>
              <p className="mb-3 font-semibold">Mode de livraison</p>

              <label className="flex gap-3">
                <input
                  type="radio"
                  name="delivery"
                  value="domicile"
                  checked={form.delivery === "domicile"}
                  onChange={(e) =>
                    setForm({ ...form, delivery: e.target.value })
                  }
                />
                Livraison à domicile
              </label>

              <label className="mt-3 flex gap-3">
                <input
                  type="radio"
                  name="delivery"
                  value="bureau"
                  checked={form.delivery === "bureau"}
                  onChange={(e) =>
                    setForm({ ...form, delivery: e.target.value })
                  }
                />
                Retrait au bureau du transporteur
              </label>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">Code promo (facultatif)</label>
              <input value={form.couponCode} onChange={(e) => setForm({ ...form, couponCode: e.target.value.toUpperCase() })} placeholder="Ex. FAIROUZ10" className="w-full rounded-xl border p-3" />
              {couponMessage && <p className={couponDiscount > 0 ? "mt-1 text-sm text-green-700" : "mt-1 text-sm text-amber-700"}>{couponMessage}</p>}
            </div>

            <div className="rounded-xl bg-[#f8f5ed] p-4">
              <p className="font-semibold">
                Total des produits :{" "}
                {new Intl.NumberFormat("fr-DZ").format(totalPrice)} DA
              </p>
              <p className="mt-2 text-sm text-gray-600">
                Frais de livraison : {shippingFee === null ? "à confirmer" : new Intl.NumberFormat("fr-DZ").format(shippingFee) + " DA"}
              </p>
              {shippingError && <p className="mt-1 text-sm text-amber-700">{shippingError}</p>}
              {couponDiscount > 0 && <p className="mt-2 text-sm text-green-700">Réduction code promo : -{new Intl.NumberFormat("fr-DZ").format(couponDiscount)} DA</p>}
              <p className="mt-2 font-semibold">Total estimé : {new Intl.NumberFormat("fr-DZ").format(totalPrice - couponDiscount + (shippingFee ?? 0))} DA</p>
              <p className="mt-2 text-sm">
                Paiement à la livraison.
              </p>
            </div>

            {error && (
              <p className="text-sm text-red-600">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting || shippingFee === null}
              className="w-full rounded-full bg-[#183c2e] px-6 py-4 font-semibold text-white disabled:opacity-60"
            >
              {submitting ? "Enregistrement..." : "Confirmer ma commande"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
