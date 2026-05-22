export const CATEGORIES = [
  { id: "humanitarian", label: "Humanitarian" },
  { id: "medical",      label: "Medical" },
  { id: "public-good",  label: "Public Good" },
  { id: "education",    label: "Education" },
  { id: "creators",     label: "Creators" },
  { id: "emergency",    label: "Emergency" },
  { id: "other",        label: "Other" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export function categoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? "Other";
}
