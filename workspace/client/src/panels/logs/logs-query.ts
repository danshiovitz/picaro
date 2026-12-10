export function buildLogQuery(
  form: HTMLFormElement,
  extra: { count?: number; maxId?: number; minId?: number } = {},
) {
  const params = new URLSearchParams({ count: String(extra.count ?? 100) });
  for (const name of [
    "minTime",
    "maxTime",
    "minLevel",
    "source",
    "containsText",
  ]) {
    const value = (
      form.elements.namedItem(name) as
        HTMLInputElement | HTMLSelectElement | null
    )?.value;
    if (value)
      params.set(
        name,
        name.endsWith("Time") ? String(new Date(value).getTime()) : value,
      );
  }
  if (extra.maxId !== undefined) params.set("maxId", String(extra.maxId));
  if (extra.minId !== undefined) params.set("minId", String(extra.minId));
  return params;
}
