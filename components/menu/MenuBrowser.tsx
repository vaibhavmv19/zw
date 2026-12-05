"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MenuItemCard } from "@/components/menu/MenuItemCard";
import { SearchIcon } from "@/components/ui";
import { inr } from "@/lib/format";
import type { Category, MenuItem } from "@/lib/types";

export function MenuBrowser({
  categories,
  items,
}: {
  categories: Category[];
  items: MenuItem[];
}) {
  const [query, setQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [bestOnly, setBestOnly] = useState(false);
  const [active, setActive] = useState(categories[0]?.id ?? "");
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if (vegOnly && item.veg !== "veg") return false;
      if (bestOnly && !item.bestseller) return false;
      if (!needle) return true;
      return `${item.name} ${item.description}`.toLowerCase().includes(needle);
    });
  }, [items, query, vegOnly, bestOnly]);

  const groups = useMemo(
    () =>
      categories
        .map((category) => ({
          category,
          items: filtered.filter((item) => item.categoryId === category.id),
        }))
        .filter((group) => group.items.length > 0),
    [categories, filtered],
  );

  const groupKey = groups.map((group) => group.category.id).join(",");

  useEffect(() => {
    const nodes = groupKey
      .split(",")
      .filter(Boolean)
      .map((id) => document.getElementById(`cat-${id}`))
      .filter((node): node is HTMLElement => Boolean(node));
    if (!nodes.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id.replace("cat-", ""));
      },
      { rootMargin: "-110px 0px -62% 0px", threshold: 0 },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [groupKey]);

  useEffect(() => {
    tabRefs.current[active]?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [active]);

  const jumpTo = (id: string) => {
    setActive(id);
    document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const nothingMatches = groups.length === 0;

  return (
    <div>
      {/* search + filters */}
      <div className="px-4 pb-3">
        <div className="flex items-center gap-2 rounded-xl bg-canvas px-3 py-2.5 ring-1 ring-line focus-within:ring-brand/40">
          <SearchIcon className="h-4 w-4 text-muted" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search for a dish"
            className="w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-muted"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-[11px] font-bold text-muted"
            >
              Clear
            </button>
          ) : null}
        </div>

        <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setVegOnly((value) => !value)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${
              vegOnly
                ? "border-good/40 bg-good/10 text-good"
                : "border-line bg-white text-ink-soft"
            }`}
          >
            <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border-[1.5px] border-current">
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
            </span>
            Veg only
          </button>
          <button
            type="button"
            onClick={() => setBestOnly((value) => !value)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${
              bestOnly
                ? "border-brand/40 bg-brand-soft text-brand-700"
                : "border-line bg-white text-ink-soft"
            }`}
          >
            ★ Bestsellers
          </button>
        </div>
      </div>

      {/* sticky category tabs */}
      {!nothingMatches ? (
        <div className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar px-3 py-2">
            {groups.map((group) => {
              const isActive = group.category.id === active;
              return (
                <button
                  key={group.category.id}
                  ref={(node) => {
                    tabRefs.current[group.category.id] = node;
                  }}
                  type="button"
                  onClick={() => jumpTo(group.category.id)}
                  className={`relative shrink-0 rounded-lg px-3 py-2 text-[12.5px] font-bold transition ${
                    isActive ? "text-brand" : "text-muted hover:text-ink-soft"
                  }`}
                >
                  {group.category.name}
                  <span className="ml-1 text-[10px] font-semibold text-muted">
                    {group.items.length}
                  </span>
                  {isActive ? (
                    <span className="absolute inset-x-2 -bottom-[9px] h-[3px] rounded-full bg-brand" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {nothingMatches ? (
        <div className="px-6 py-16 text-center">
          <p className="text-[15px] font-bold text-ink">No dishes match that</p>
          <p className="mt-1 text-[13px] text-muted">
            Try another keyword or switch off the veg filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setVegOnly(false);
              setBestOnly(false);
            }}
            className="mt-4 rounded-full bg-brand px-4 py-2 text-[12.5px] font-bold text-white"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="pb-4">
          {groups.map((group) => (
            <section key={group.category.id} id={`cat-${group.category.id}`} className="scroll-mt-[92px]">
              <div className="flex items-center gap-3 px-4 pb-1 pt-5">
                <h2 className="text-[13px] font-extrabold uppercase tracking-[0.08em] text-ink-soft">
                  {group.category.name}
                </h2>
                <span className="text-[11px] font-semibold text-muted">
                  {group.items.length} items
                </span>
                <span className="h-px flex-1 bg-line" />
              </div>
              <div className="divide-y divide-line/80">
                {group.items.map((item) => (
                  <MenuItemCard key={item.id} item={item} currency={inr} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
