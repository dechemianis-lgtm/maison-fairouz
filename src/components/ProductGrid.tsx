"use client";

import { useEffect, useState } from "react";
import { products as fallbackProducts, type Product } from "@/data/products";
import ProductCard from "@/components/ProductCard";
import { getSupabase } from "@/lib/supabase";

type Promotion = { product_id: string | null; discount_type: "percent" | "fixed"; discount_value: number; starts_at: string | null; ends_at: string | null };

export default function ProductGrid() {
  const [products, setProducts] = useState<Product[]>(fallbackProducts);
  useEffect(() => {
    let active = true;
    const supabase = getSupabase();
    Promise.all([
      supabase.from("products").select("*").eq("active", true).order("name"),
      supabase.from("promotions").select("product_id,discount_type,discount_value,starts_at,ends_at").eq("active", true),
    ]).then(([productResult, promotionResult]) => {
      if (!active || productResult.error || !productResult.data) return;
      const now = Date.now();
      const validPromos = (promotionResult.data ?? []) as Promotion[];
      const priced = (productResult.data as Product[]).map(product => {
        const eligible = validPromos.filter(p => (p.product_id === null || p.product_id === product.id) && (!p.starts_at || new Date(p.starts_at).getTime() <= now) && (!p.ends_at || new Date(p.ends_at).getTime() >= now));
        const reduction = eligible.reduce((best,p) => Math.max(best,p.discount_type === "percent" ? Math.floor(product.price * Math.min(p.discount_value,100) / 100) : Math.min(p.discount_value,product.price)),0);
        return reduction > 0 ? {...product, originalPrice: product.price, price: product.price - reduction} : product;
      });
      setProducts(priced);
    });
    return () => { active = false; };
  }, []);
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {products.filter(product => product.active !== false).map(product => <ProductCard key={product.id} product={product} />)}
    </div>
  );
}
