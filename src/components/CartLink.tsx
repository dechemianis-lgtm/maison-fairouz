
"use client";

import Link from "next/link";
import { useCart } from "@/components/CartProvider";

export default function CartLink() {
  const { totalItems } = useCart();

  return (
    <Link
      href="/panier"
      className="rounded-full border border-[#183c2e] px-4 py-2 text-sm transition hover:bg-[#183c2e] hover:text-white"
    >
      ♡ Panier ({totalItems})
    </Link>
  );
}