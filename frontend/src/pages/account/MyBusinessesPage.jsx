import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Store, ChevronRight } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";

const roleLabel = (role) => (role === "super" ? "Super admin" : "Admin");

const MyBusinessesPage = () => {
  const { businessRoles } = useAuth();
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return businessRoles;
    return businessRoles.filter(
      (b) => b.name.toLowerCase().includes(term) || b.slug.toLowerCase().includes(term)
    );
  }, [businessRoles, search]);

  return (
    <main className="px-4 pt-4 pb-10 animate-fade-slide-up">
      <div className="relative mb-4">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
        <input
          className="w-full h-12 pl-9 pr-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
          placeholder="Buscar negocio…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered.length ? (
        <ul className="list-none p-0 m-0 space-y-3">
          {filtered.map((b) => (
            <li key={b.id}>
              <Link
                to={`/admin/${b.id}/productos`}
                className="flex items-center gap-3 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 no-underline"
              >
                <span className="grid place-items-center w-11 h-11 shrink-0 rounded-ate-md bg-ate-bg-badge">
                  <Store size={18} className="text-ate-text-primary" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
                    {b.name}
                  </span>
                  <span className="block text-ate-2xs text-ate-text-hint truncate">
                    /{b.slug} · {roleLabel(b.role)}
                  </span>
                </span>
                <ChevronRight size={18} className="text-ate-text-hint shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
          <Store size={26} className="mx-auto mb-2 text-ate-text-hint" />
          <p className="text-ate-sm text-ate-text-secondary m-0">
            {search ? "Sin resultados." : "Todavía no tienes negocios asignados."}
          </p>
        </div>
      )}
    </main>
  );
};

export default MyBusinessesPage;
