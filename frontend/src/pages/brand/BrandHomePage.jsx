import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BRAND_NAME, deliveryLink } from "../../config.js";
import { storefrontService } from "../../services/storefrontService.js";
import Logo from "../../components/layout/Logo.jsx";
import BrandHero from "../../components/brand/BrandHero.jsx";
import BrandPillars from "../../components/brand/BrandPillars.jsx";
import BrandPromise from "../../components/brand/BrandPromise.jsx";
import BrandDirectory from "../../components/brand/BrandDirectory.jsx";
import BrandCta from "../../components/brand/BrandCta.jsx";
import BrandFooter from "../../components/brand/BrandFooter.jsx";

const BrandHomePage = () => {
  const [search, setSearch] = useState("");

  const { data: businesses, isLoading } = useQuery({
    queryKey: ["brand", "directory"],
    queryFn: () => storefrontService.directory(),
  });

  const filtered = (businesses || []).filter((business) =>
    business.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="min-h-screen bg-ate-bg-page">
      <header className="sticky top-0 z-30 bg-ate-bg-page border-b border-ate-border">
        <div className="h-16 px-5 flex items-center gap-3">
          <Logo size="lg" />
          <span className="font-bold tracking-tight text-ate-base text-ate-text-primary">
            {BRAND_NAME}
          </span>
          <div className="flex-1" />
          <a
            href={deliveryLink()}
            className="ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold px-4 grid place-items-center no-underline"
          >
            Pedir ahora
          </a>
        </div>
      </header>

      <main className="animate-fade-slide-up">
        <BrandHero businesses={businesses || []} />
        <BrandPillars />
        <BrandPromise />
        <BrandDirectory
          businesses={filtered}
          isLoading={isLoading}
          search={search}
          onSearchChange={setSearch}
        />
        <BrandCta />
      </main>

      <BrandFooter />
    </div>
  );
};

export default BrandHomePage;
