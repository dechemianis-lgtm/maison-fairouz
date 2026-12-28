
"use client";

import Link from "next/link";
import { useCart } from "@/components/CartProvider";

function formatPrice(price: number) {
  return new Intl.NumberFormat("fr-DZ").format(price) + " DA";
}

export default function CartPage() {
  const { items, removeFromCart, updateQuantity, totalPrice } = useCart();

  return (
    <main className="min-h-screen bg-[#f8f5ed] px-5 py-12 text-[#183c2e]">
      <div className="mx-auto max-w-4xl">
        <Link href="/" className="text-sm underline">
          Retour à la boutique
        </Link>

        <h1 className="mt-8 text-3xl font-serif">Votre panier</h1>

        {items.length === 0 ? (
          <div className="mt-10 rounded-2xl bg-white p-8 text-center">
            <p className="text-lg">Votre panier est vide.</p>
            <Link
              href="/"
              className="mt-6 inline-block rounded-full bg-[#183c2e] px-6 py-3 text-white"
            >
              Découvrir nos confitures
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-8 space-y-4">
              {items.map((item) => (
                <div
                  key={item.product.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5"
                >
                  <div>
                    <h2 className="font-semibold">{item.product.name}</h2>
                    <p className="mt-1 text-sm text-gray-600">
                      {formatPrice(item.product.price)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                      className="rounded-full border px-3 py-1"
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                      className="rounded-full border px-3 py-1"
                    >
                      +
                    </button>
                    <button
                      onClick={() => removeFromCart(item.product.id)}
                      className="ml-2 text-sm text-red-700 underline"
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 rounded-2xl bg-white p-6">
              <div className="flex justify-between text-lg font-semibold">
                <span>Total</span>
                <span>{formatPrice(totalPrice)}</span>
              </div>
              <p className="mt-3 text-sm text-gray-500">
                Les frais de livraison seront calculés lors de la commande.
              </p>
              <Link
  href="/commande"
  className="mt-6 block w-full rounded-full bg-[#183c2e] px-6 py-4 text-center text-white"
>
  Passer ma commande
</Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
