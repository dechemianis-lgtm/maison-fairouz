
import ProductGrid from "@/components/ProductGrid";
import CartLink from "@/components/CartLink";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#f8f5ed] text-[#183c2e]">
      <header className="border-b border-[#d8c9a5] bg-[#f8f5ed]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div>
            <h1 className="font-serif text-2xl font-bold tracking-wide">
              MAISON FAIROUZ
            </h1>
            <p className="mt-1 text-xs tracking-widest text-[#a18142]">
              L'ÉLÉGANCE DU GOÛT
            </p>
          </div>
          <CartLink />
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 py-16 text-center">
        <p className="mb-4 text-sm tracking-[0.3em] text-[#a18142]">
          NOS CRÉATIONS GOURMANDES
        </p>
        <h2 className="font-serif text-4xl font-semibold md:text-6xl">
          Le goût de l'authenticité
        </h2>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-gray-600">
          Découvrez nos confitures soigneusement sélectionnées,
          préparées pour offrir un moment de plaisir à chaque dégustation.
        </p>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-20">
        <div className="mb-10 text-center">
          <h2 className="font-serif text-3xl">Notre collection</h2>
          <p className="mt-3 text-sm text-gray-500">
            Des saveurs classiques, gourmandes et premium.
          </p>
        </div>

        <ProductGrid />
      </section>

      <footer className="border-t border-[#d8c9a5] px-6 py-8 text-center">
        <p className="font-serif text-lg">MAISON FAIROUZ</p>
        <p className="mt-2 text-sm text-gray-500">
          L'élégance du goût
        </p>
      </footer>
    </main>
  );
}
