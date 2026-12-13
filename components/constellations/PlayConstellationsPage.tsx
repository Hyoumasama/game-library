"use client";

import { useRef, useState } from "react";
import AppNav from "@/components/AppNav";
import { useIsAdmin } from "@/lib/useAdminStatus";
import { orderedGames, type PlayRoute } from "@/lib/constellations";
import ConstellationRoute from "./ConstellationRoute";
import { AddGamesToRouteModal, EditRouteModal, RouteDialog as RouteModal } from "./RouteModals";
import "./constellations.css";

type RouteDialog = { kind: "add" } | { kind: "edit" | "games" | "delete"; id: string };

export default function PlayConstellationsPage({ initialRoutes, initialError }: {
  initialRoutes: PlayRoute[];
  initialError: string;
}) {
  const [routes, setRoutes] = useState(initialRoutes);
  const [modal, setModal] = useState<RouteDialog | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [message, setMessage] = useState("");
  const [refreshRequired, setRefreshRequired] = useState(false);
  const saving = useRef(false);
  const isAdmin = useIsAdmin();
  const blocked = Boolean(initialError) || refreshRequired;
  const modalRoute = modal && modal.kind !== "add" ? routes.find(route => route.id === modal.id) : undefined;

  function open(dialog: RouteDialog) {
    setError("");
    setMessage("");
    setModal(dialog);
  }

  async function save(action: "create" | "save" | "delete", data: Partial<PlayRoute>, route?: PlayRoute) {
    if (saving.current || blocked) return false;
    saving.current = true;
    setBusy(true);
    setError("");
    setMessage(action === "delete" ? "Deleting…" : "Saving…");
    try {
      const response = await fetch("/api/play-routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...route,
          ...data,
          action,
          games: (data.games ?? route?.games)?.map(({ game_id, status }) => ({ game_id, status })),
        }),
      });
      const result = await response.json();
      if (response.status === 409) setRefreshRequired(true);
      if (!response.ok) throw new Error(result.error || "Unable to save route.");

      setRefreshRequired(true);
      const reload = await fetch("/api/play-routes", { cache: "no-store" });
      if (!reload.ok) throw new Error("Saved, but unable to reload routes. Refresh before editing.");
      const fresh = await reload.json();
      setRoutes(fresh.routes);
      setRefreshRequired(false);
      setMessage(action === "delete" ? "Route deleted" : "Routes saved");
      return true;
    } catch (err) {
      setMessage("");
      setError(err instanceof Error ? err.message : "Unable to save.");
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="constellations-page">
      <div className="constellations-shell">
        <AppNav />
        <header className="constellations-header">
          <h1>Play Constellations</h1>
          {isAdmin && <button type="button" className="primary" disabled={busy || blocked}
            onClick={() => open({ kind: "add" })}>+ Add Route</button>}
        </header>
        {error && !modal && <p className="route-error" role="alert">{error}</p>}
        <p className="save-message" role="status">{message}</p>
        <div className="routes-area">
          {routes.map(route => (
            <ConstellationRoute key={route.id} route={route} isAdmin={isAdmin} disabled={busy || blocked}
              onEdit={() => open({ kind: "edit", id: route.id })}
              onAdd={() => open({ kind: "games", id: route.id })}
              onDelete={() => open({ kind: "delete", id: route.id })}
            />
          ))}
          {!routes.length && !initialError && <p className="route-empty">No routes yet.</p>}
        </div>
      </div>
      {modal?.kind === "add" && <EditRouteModal busy={busy} error={error}
        onClose={() => setModal(null)} onSave={data => save("create", data)} />}
      {modal?.kind === "edit" && modalRoute && <EditRouteModal key={modalRoute.id}
        route={modalRoute} busy={busy} error={error}
        onClose={() => setModal(null)} onSave={data => save("save", data, modalRoute)} />}
      {modal?.kind === "delete" && modalRoute && (
        <RouteModal title="Delete Route" busy={busy} error={error} onClose={() => setModal(null)}>
          <p>Delete “{modalRoute.name}”? Its games will stay in your library.</p>
          <footer>
            <button type="button" disabled={busy} onClick={() => setModal(null)}>Cancel</button>
            <button type="button" className="danger" disabled={busy || blocked}
              onClick={async () => {
                if (await save("delete", {}, modalRoute)) setModal(null);
              }}>
              Delete Route
            </button>
          </footer>
        </RouteModal>
      )}
      {modal?.kind === "games" && modalRoute && <AddGamesToRouteModal route={modalRoute} busy={busy} error={error}
        onClose={() => setModal(null)}
        onAdd={games => save("save", {
          games: orderedGames([
            ...modalRoute.games,
            ...games.map(game => ({ game_id: game.id, game, position: 0, status: "upcoming" as const })),
          ]),
        }, modalRoute)}
      />}
    </main>
  );
}
