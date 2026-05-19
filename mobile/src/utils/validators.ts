export function isValidEmail(value: string): boolean {
  const v = String(value || "").trim();
  if (!v) return false;
  // Simple, practical email check (same spirit as web client-side checks)
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

