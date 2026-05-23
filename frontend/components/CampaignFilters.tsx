"use client";

import { CATEGORIES } from "@/lib/categories";
import type { Campaign } from "@/lib/contract";
import { SearchTypeahead } from "./SearchTypeahead";

export type Sort = "newest" | "ending-soon" | "most-raised" | "closest-to-goal";

export const SORTS: { id: Sort; label: string }[] = [
  { id: "newest",          label: "Newest" },
  { id: "ending-soon",     label: "Ending soon" },
  { id: "most-raised",     label: "Most raised" },
  { id: "closest-to-goal", label: "Closest to goal" },
];

export function CampaignFilters({
  q, setQ,
  category, setCategory,
  status, setStatus,
  sort, setSort,
  campaigns,
}: {
  q: string;        setQ: (v: string) => void;
  category: string; setCategory: (v: string) => void;
  status: string;   setStatus: (v: string) => void;
  sort: Sort;       setSort: (v: Sort) => void;
  campaigns: Campaign[];
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
      <div className="md:col-span-5">
        <SearchTypeahead value={q} onChange={setQ} campaigns={campaigns} />
      </div>

      <select
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        className="field md:col-span-3"
        aria-label="Category"
      >
        <option value="">All categories</option>
        {CATEGORIES.map((c) => (
          <option key={c.id} value={c.id}>{c.label}</option>
        ))}
      </select>

      <select
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        className="field md:col-span-2"
        aria-label="Status"
      >
        <option value="">All statuses</option>
        <option value="active">Live</option>
        <option value="expired-goal-met">Goal met</option>
        <option value="expired-goal-missed">Missed</option>
        <option value="cancelled">Cancelled</option>
      </select>

      <select
        value={sort}
        onChange={(e) => setSort(e.target.value as Sort)}
        className="field md:col-span-2"
        aria-label="Sort"
      >
        {SORTS.map((s) => (
          <option key={s.id} value={s.id}>{s.label}</option>
        ))}
      </select>
    </div>
  );
}
