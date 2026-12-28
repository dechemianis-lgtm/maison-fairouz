
"use client";

import { useState } from "react";
import Image from "next/image";
import type { Product } from "@/data/products";
import { useCart } from "@/components/CartProvider";

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const [imageError, setImageError] = useState(false);
  const { addToCart } = useCart();

  return (
    <article className="overflow-hidden rounded-2xl border border-[#e8dfcf] bg-[#fffdf8] shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
      <div className="relative flex h-64 items-center justify-center bg-[#f3eee3]">
        {!imageError ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <span className="text-7xl">🍯</span>
        )}
      </div>

      <div className="p-5">
        <p className="mb-2 text-xs uppercase tracking-widest text-[#a58a50]">
          {product.originalPrice && <span className="mb-2 inline-block rounded-full bg-[#a17c3e] px-3 py-1 text-xs font-semibold text-white">PROMOTION</span>}
          {product.category}
        </p>

        <h3 className="text-xl font-semibold text-[#183b2b]">
          {product.name}
        </h3>

        <p className="mt-2 text-sm text-[#777064]">
          {product.description}
        </p>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-lg font-bold text-[#183b2b]">
            {product.price.toLocaleString("fr-DZ")} DA {product.originalPrice && <span className="ml-2 text-sm font-normal text-gray-500 line-through">{product.originalPrice.toLocaleString("fr-DZ")} DA</span>}
          </span>
          <span className="text-sm text-[#777064]">
            {product.weight} g
          </span>
        </div>

        {product.stock === 0 && <p className="mt-4 text-center text-sm font-semibold text-red-700">RUPTURE DE STOCK</p>}
        <button
          disabled={product.stock === 0}
          onClick={() => addToCart(product)}
          className="mt-5 w-full bg-[#183c2e] px-5 py-3 text-sm font-semibold tracking-wider text-white transition hover:bg-[#a17c3e] disabled:cursor-not-allowed disabled:bg-gray-400"
        >
          AJOUTER AU PANIER
        </button>
      </div>
    </article>
  );
}