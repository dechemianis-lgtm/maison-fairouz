
export type ProductCategory = "Classique" | "Gourmande" | "Premium";

export interface Product {
  id: string;
  name: string;
  description: string;
  category: ProductCategory;
  price: number;
  weight: number;
  image: string;
  featured?: boolean;
  stock?: number | null;
  active?: boolean;
  originalPrice?: number;
}

export const products: Product[] = [
  {
    id: "fraise",
    name: "Confiture de fraises",
    description: "Douce, parfumée et très appréciée.",
    category: "Classique",
    price: 450,
    weight: 250,
    image: "/images/produits/fraise.jpg",
  },
  {
    id: "abricot",
    name: "Confiture d'abricots",
    description: "Sucrée, légèrement acidulée et fondante.",
    category: "Classique",
    price: 450,
    weight: 250,
    image: "/images/produits/abricot.jpg",
  },
  {
    id: "figue-noix",
    name: "Figue et noix",
    description: "Riche, gourmande et raffinée.",
    category: "Classique",
    price: 450,
    weight: 250,
    image: "/images/produits/figue.jpg",
    featured: true,
  },
  {
    id: "mangue-passion",
    name: "Mangue et fruit de la passion",
    description: "Exotique, fruitée et légèrement acidulée.",
    category: "Gourmande",
    price: 550,
    weight: 250,
    image: "/images/produits/mangue.jpg",
  },
  {
    id: "framboise-myrtille",
    name: "Framboise et myrtille",
    description: "Un mélange intense et parfumé.",
    category: "Gourmande",
    price: 550,
    weight: 250,
    image: "/images/produits/framboise.jpg",
  },
  {
    id: "orange-cannelle",
    name: "Orange et cannelle",
    description: "Une association chaleureuse et élégante.",
    category: "Premium",
    price: 670,
    weight: 250,
    image: "/images/produits/orange.jpg",
  },
  {
    id: "pack-decouverte",
    name: "Pack Découverte MAISON FAIROUZ",
    description:
      "Les 6 saveurs MAISON FAIROUZ réunies dans un coffret élégant. 6 pots de 250 g.",
    category: "Premium",
    price: 2800,
    weight: 1500,
    image: "/images/produits/pack.jpg",
    featured: true,
  },
];

export function formatPrice(price: number): string {
  return `${new Intl.NumberFormat("fr-DZ").format(price)} DA`;
}
