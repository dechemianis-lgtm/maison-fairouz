"use client";

import { useEffect, useState } from "react";
import { products as fallbackProducts, type Product } from "@/data/products";
import ProductCard from "@/components/ProductCard";
import { getSupabase } from "@/lib/supabase";

export default function ProductGrid() {
  const [products, setProducts] = useState<Product[]>(fallbackProducts);
  useEffect(() => {
    const supabase = getSupabase();
    supabase.from("products").select("*").eq("active", true).order("name").then(({ data, error }) => {
      if (!error && data) setProducts(data as Product[]);
    });
  }, []);
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {products.filter((product) => product.active !== false).map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
