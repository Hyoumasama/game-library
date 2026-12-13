"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import SafeImage from "@/components/SafeImage";
import { getBestCover } from "@/lib/gameMappers";
import {
  verticalConstellationSlots,
  displayState,
  getConnectionState,
  type PlayRoute,
  type RouteGame,
} from "@/lib/constellations";

type VisualState = ReturnType<typeof displayState>;
function connectionColor(state: VisualState) {
  return state === "current" ? "#f4f7ff" : state === "completed" ? "#f5c451" : stateColor(state);
}
function stateColor(state: VisualState) {
  if (state === "current") return "#edf4ff";
  if (state === "completed") return "#e9be70";
  return "var(--route-color)";
}

function ConstellationGameNode({ entry, index, state, onHover }: {
  entry: RouteGame;
  index: number;
  state: VisualState;
  onHover: (index: number | null) => void;
}) {
  const cover = getBestCover(entry.game);
  return (
    <Link
      href={`/game/${entry.game_id}`}
      className={`star-node state-${state}`}
      onMouseEnter={() => onHover(index)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(index)}
      onBlur={() => onHover(null)}
      aria-label={entry.game.title ?? `Game ${entry.game_id}`}
    >
      <span className="star-cover">
        {cover ? <SafeImage src={cover} alt="" fill sizes="110px" className="object-cover" /> : <span>✦</span>}
        {state === "completed" && <span className="star-completed" aria-hidden="true">✓</span>}
      </span>
      <span className="star-title">{entry.game.title}</span>
    </Link>
  );
}

export function ConstellationConnections({
  states,
  active,
  previousState,
  followingGroupState,
}: {
  states: VisualState[];
  active: number | null;
  previousState?: VisualState;
  followingGroupState?: VisualState;
}) {
  const id = useId().replace(/:/g, "_");
  const slots = verticalConstellationSlots(states.length);
  const segments = states.slice(0, -1).flatMap((state, i) => {
    const a = slots[i],
      b = slots[i + 1],
      middle = (a.y + b.y) / 2;
    const center = { x: (a.x + b.x) / 2, y: middle };
    return [{
      key: `pair-${i}`,
      start: state,
      end: state,
      fade: state !== states[i + 1],
      reverse: false,
      from: state, to: states[i + 1],
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      d: `M ${a.x} ${a.y} C ${a.x} ${(a.y + middle) / 2}, ${(3 * a.x + b.x) / 4} ${(a.y + 3 * middle) / 4}, ${center.x} ${center.y}`,
      lit: active === i || active === i + 1,
      star: center,
    }, {
      key: `pair-${i}-end`,
      start: states[i + 1], end: states[i + 1],
      fade: state !== states[i + 1], reverse: true,
      from: state, to: states[i + 1],
      x1: a.x, y1: a.y, x2: b.x, y2: b.y,
      d: `M ${center.x} ${center.y} C ${(a.x + 3 * b.x) / 4} ${(3 * middle + b.y) / 4}, ${b.x} ${(middle + b.y) / 2}, ${b.x} ${b.y}`,
      lit: active === i || active === i + 1,
      star: center,
    }];
  });
  // Group boundaries are the midpoint: each side follows its nearest game.
  if (previousState)
    segments.unshift({
      key: "previous",
      start: states[0],
      end: states[0],
      fade: previousState !== states[0], reverse: true,
      from: previousState, to: states[0],
      x1: 50,
      y1: -slots[0].y,
      x2: slots[0].x,
      y2: slots[0].y,
      d: `M 50 0 C 50 0, ${slots[0].x} 0, ${slots[0].x} ${slots[0].y}`,
      lit: active === -1 || active === 0,
      star: { x: 50, y: 0 },
    });
  if (followingGroupState)
    segments.push({
      key: "following-group",
      start: states[states.length - 1],
      end: states[states.length - 1],
      fade: followingGroupState !== states[states.length - 1], reverse: false,
      from: states[states.length - 1], to: followingGroupState,
      x1: slots[slots.length - 1].x,
      y1: slots[slots.length - 1].y,
      x2: 50,
      y2: 200 - slots[slots.length - 1].y,
      d: `M ${slots[slots.length - 1].x} ${slots[slots.length - 1].y} C ${slots[slots.length - 1].x} 100, 50 100, 50 100`,
      lit: active === states.length - 1 || active === states.length,
      star: { x: 50, y: 100 },
    });
  return (
    <svg
      className="constellation-lines"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        {segments.filter(s => s.fade).map(segment => (
          <linearGradient key={segment.key} id={`${id}-${segment.key}-blend`} gradientUnits="userSpaceOnUse" x1="0" y1={segment.y1} x2="0" y2={segment.y2}>
            <stop offset="0%" stopColor={connectionColor(segment.from)} stopOpacity={segment.from === "normal" ? 0.28 : 0.95} />
            <stop offset="100%" stopColor={connectionColor(segment.to)} stopOpacity={segment.to === "normal" ? 0.28 : 0.95} />
          </linearGradient>
        ))}
        <filter
          id={`${id}-glow`}
          x="-50%"
          y="-50%"
          width="200%"
          height="200%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="0.3" />
        </filter>
      </defs>
      {segments.map((segment) => {
        const state = getConnectionState(segment.start, segment.end);
        const color = segment.fade ? `url(#${id}-${segment.key}-blend)` : connectionColor(state);
        return (
          <g
            key={segment.key}
            className={`connection-segment connection-${state} ${segment.fade ? "connection-blended" : ""} ${segment.lit ? "lit" : ""} ${state === "current" ? "has-current" : ""}`}
          >
            <path
              className="connection-glow"
              d={segment.d}
              stroke={color}
              filter={`url(#${id}-glow)`}
            />
            <path className="connection-stroke" d={segment.d} stroke={color} />
            {state === "current" && (
              <path
                className="connection-energy"
                d={segment.d}
                stroke={segment.fade ? color : "#ffffff"}
                pathLength={100}
              />
            )}
            <circle
              cx={segment.star.x}
              cy={segment.star.y}
              r=".3"
              fill={color}
            />
          </g>
        );
      })}
    </svg>
  );
}
export default function ConstellationRoute({ route, isAdmin, disabled, onEdit, onAdd, onDelete }: {
  route: PlayRoute;
  isAdmin: boolean;
  disabled: boolean;
  onEdit: () => void;
  onAdd: () => void;
  onDelete: () => void;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const actionsId = useId();

  useEffect(() => {
    if (!actionsOpen) return;
    function closeOutside(event: Event) {
      if (!actionsRef.current?.contains(event.target as Node)) setActionsOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [actionsOpen]);

  function runAction(action: () => void) {
    setActionsOpen(false);
    triggerRef.current?.focus();
    action();
  }

  const pages = Math.max(1, Math.ceil(route.games.length / 6));
  return (
    <section
      className="constellation-route"
      style={{ "--route-color": route.accent } as CSSProperties}
      aria-label={route.name}
    >
      <header>
        <div className="route-heading">
          <span className="route-symbol">{route.icon}</span>
          <div>
            <h2>{route.name}</h2>
            {route.description && <p>{route.description}</p>}
          </div>
        </div>
        {isAdmin && (
          <div
            className="route-actions"
            ref={actionsRef}
            onKeyDown={event => {
              if (event.key === "Escape" && actionsOpen) {
                setActionsOpen(false);
                triggerRef.current?.focus();
              }
            }}
          >
            <button type="button" ref={triggerRef} className="route-actions-trigger" disabled={disabled}
              aria-label={`Options for ${route.name}`} aria-expanded={actionsOpen} aria-controls={actionsId}
              onClick={() => setActionsOpen(open => !open)}>
              <span aria-hidden="true">⋯</span>
            </button>
            <div className="route-actions-list" id={actionsId} hidden={!actionsOpen}>
              <button type="button" disabled={disabled} onClick={() => runAction(onAdd)}>Add Games</button>
              <button type="button" disabled={disabled} onClick={() => runAction(onEdit)}>Edit</button>
              <button type="button" className="danger" disabled={disabled} onClick={() => runAction(onDelete)}>Delete Route</button>
            </div>
          </div>
        )}
      </header>
      {!route.games.length ? (
        <p className="route-empty">No games yet.</p>
      ) : (
        <div className="constellation-scroll">
          <div
            className="constellation-track"
            style={{ "--pages": pages } as CSSProperties}
          >
            {Array.from({ length: pages }, (_, page) => {
              const batch = route.games.slice(page * 6, page * 6 + 6);
              const slots = verticalConstellationSlots(batch.length);
              return (
                <div className="constellation-segment" key={page} style={{ "--segment-height": `${batch.length * 165}px` } as CSSProperties}>
                  <ConstellationConnections
                    states={batch.map((_, i) =>
                      displayState(route.games, page * 6 + i),
                    )}
                    active={active === null ? null : active - page * 6}
                    previousState={
                      page > 0
                        ? displayState(route.games, page * 6 - 1)
                        : undefined
                    }
                    followingGroupState={
                      page < pages - 1
                        ? displayState(route.games, page * 6 + 6)
                        : undefined
                    }
                  />
                  {batch.map((entry, i) => (
                    <div
                      className="star-slot"
                      key={entry.game_id}
                      style={
                        {
                          "--x": `${slots[i].x}%`,
                          "--y": `${slots[i].y}%`,
                          "--connection-color": connectionColor(displayState(route.games, page * 6 + i)),
                          "--connection-end-color": connectionColor(page * 6 + i + 1 < route.games.length ? displayState(route.games, page * 6 + i + 1) : "normal"),
                          "--connection-mid-color": page * 6 + i + 1 < route.games.length && displayState(route.games, page * 6 + i) === displayState(route.games, page * 6 + i + 1) ? connectionColor(displayState(route.games, page * 6 + i)) : "transparent",
                        } as CSSProperties
                      }
                    >
                      <ConstellationGameNode
                        entry={entry}
                        index={page * 6 + i}
                        state={displayState(route.games, page * 6 + i)}
                        onHover={setActive}
                      />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
