type Brand = {
  name: string;
  tagline: string;
};

const brands: Brand[] = [
  { name: "Aurora", tagline: "Desk & studio" },
  { name: "Fern & Field", tagline: "Home goods" },
  { name: "Northwind", tagline: "Outdoor" },
  { name: "Hearth", tagline: "Kitchen" },
  { name: "Atlas", tagline: "Travel" },
  { name: "Moss & Co.", tagline: "Everyday carry" },
];

export function PopularBrands() {
  return (
    <section aria-label="Popular brands" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h2 className="font-display text-3xl tracking-tight">Popular brands</h2>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {brands.map((brand) => (
          <div
            key={brand.name}
            className="flex flex-col items-center gap-1 rounded-lg border border-border bg-card p-4 text-center text-card-foreground"
          >
            <span className="text-sm font-semibold">{brand.name}</span>
            <span className="text-xs text-muted-foreground">{brand.tagline}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
