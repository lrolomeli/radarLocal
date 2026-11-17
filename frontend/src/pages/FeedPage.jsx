import { Link } from "react-router-dom";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { Newspaper, MapPin, Plus, Store } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { socialService } from "../services/socialService.js";
import PostCard from "../components/social/PostCard.jsx";
import PostComposer from "../components/social/PostComposer.jsx";
import EmptyState from "../ui/EmptyState.jsx";
import ErrorState from "../ui/ErrorState.jsx";

const PAGE_SIZE = 20;

const FeedPage = () => {
  const { isLoggedIn } = useAuth();
  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["social", "feed"],
    queryFn: ({ pageParam = 0 }) => socialService.feed({ limit: PAGE_SIZE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined,
  });

  const posts = data?.pages.flat() || [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["social", "feed"] });

  return (
    <main className="min-h-screen bg-ate-bg-page px-4 pt-4 pb-10 animate-fade-slide-up">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <div className="flex items-center gap-2">
          <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge text-ate-text-primary">
            <Newspaper size={18} />
          </span>
          <div>
            <h1 className="m-0 text-ate-lg font-bold text-ate-text-primary">Feed</h1>
            <p className="m-0 text-ate-2xs text-ate-text-hint">
              Recomendaciones de la comunidad
            </p>
          </div>
        </div>
        <p className="m-0 mt-2 text-ate-sm text-ate-text-secondary">
          Lo que recomiendan y publican los usuarios y negocios de tu barrio.
        </p>
        <Link
          to="/negocios"
          className="mt-3 inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-page px-3 py-2 text-ate-2xs font-bold text-ate-text-primary no-underline"
        >
          <Store size={13} /> Descubrir negocios
        </Link>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 mb-3">
        <p className="m-0 text-ate-xs font-semibold text-ate-text-primary">
          ¿Conoces un lugar que no está en el mapa?
        </p>
        <p className="m-0 mt-0.5 text-ate-2xs text-ate-text-hint">
          Agrégalo o confirma los lugares que ya recomienda la comunidad.
        </p>
        <div className="flex flex-wrap gap-2 mt-2">
          <Link
            to="/explorador/agregar"
            className="inline-flex ue-touch-target items-center gap-1.5 rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white no-underline"
          >
            <Plus size={13} /> Agregar lugar
          </Link>
          <Link
            to="/explorador"
            className="inline-flex ue-touch-target items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-page px-3 py-2 text-ate-2xs font-bold text-ate-text-primary no-underline"
          >
            <MapPin size={13} /> Confirmar lugares
          </Link>
        </div>
      </section>

      {isLoggedIn && (
        <div className="mb-3">
          <PostComposer onCreated={refresh} />
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-28 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          title="No pudimos cargar el feed"
          description="Revisa tu conexión e intenta de nuevo."
          onRetry={refetch}
        />
      ) : !posts.length ? (
        <EmptyState
          icon={Newspaper}
          title="El feed está vacío"
          description="Publica la primera recomendación o sigue a tus negocios favoritos."
          action={
            <Link
              to="/negocios"
              className="inline-flex ue-touch-target items-center gap-1.5 rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white no-underline"
            >
              <Store size={13} /> Ver negocios
            </Link>
          }
        />
      ) : (
        <>
          <ul className="list-none p-0 m-0 space-y-3">
            {posts.map((post) => (
              <li key={post.id}>
                <PostCard post={post} onChanged={refresh} />
              </li>
            ))}
          </ul>
          {hasNextPage && (
            <button
              type="button"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="mt-3 w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card py-2.5 text-ate-sm font-semibold text-ate-text-primary disabled:opacity-50"
            >
              {isFetchingNextPage ? "Cargando…" : "Cargar más"}
            </button>
          )}
        </>
      )}
    </main>
  );
};

export default FeedPage;
