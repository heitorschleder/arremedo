export const FORMATS = ["text", "json", "ndjson", "csv"] as const;
export type Format = (typeof FORMATS)[number];

type Row = string | object;

/** Nested objects become dotted keys: { address: { cep } } → { "address.cep" }. */
function flatten(value: object, prefix = "", out: Record<string, string> = {}): Record<string, string> {
  for (const [key, v] of Object.entries(value)) {
    const name = prefix ? `${prefix}.${key}` : key;
    if (v !== null && typeof v === "object") flatten(v as object, name, out);
    else if (v !== undefined) out[name] = String(v);
  }
  return out;
}

function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function csv(rows: readonly Row[]): string {
  const flat = rows.map((r) => (typeof r === "string" ? { value: r } : flatten(r)));
  const header: string[] = [];
  for (const row of flat) for (const key of Object.keys(row)) if (!header.includes(key)) header.push(key);
  const lines = [header, ...flat.map((row) => header.map((k) => row[k] ?? ""))];
  return lines.map((cells) => cells.map(csvField).join(",") + "\r\n").join("");
}

export function render(rows: readonly Row[], format: Format): string {
  switch (format) {
    case "text":
      return rows.map((r) => (typeof r === "string" ? r : JSON.stringify(r)) + "\n").join("");
    case "json":
      return JSON.stringify(rows, null, 2) + "\n";
    case "ndjson":
      return rows.map((r) => JSON.stringify(r) + "\n").join("");
    case "csv":
      return csv(rows);
  }
}
