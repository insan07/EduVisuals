export function serializeCsv(rows: (string | number)[][]): string {
  return "\uFEFF" + rows.map((row) => row.map((value) => {
    let text = String(value);
    if (typeof value === "string" && /^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }).join(",")).join("\r\n");
}
