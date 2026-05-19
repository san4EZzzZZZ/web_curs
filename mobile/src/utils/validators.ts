export function isValidEmail(value: string): boolean {
  const v = String(value || "").trim();
  if (!v) return false;
  if (/[А-Яа-яЁё]/.test(v)) return false;
  // Simple, practical email check
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

export function removeCyrillic(value: string): string {
  return String(value || "").replace(/[А-Яа-яЁё]/g, "");
}
