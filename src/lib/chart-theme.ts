/**
 * Paleta compartida para gráficos (recharts no lee tokens CSS de Tailwind,
 * así que los colores se centralizan aquí y coinciden con globals.css).
 * Tema claro: superficie blanca, hairlines crema, cobalto de identidad.
 */
export const CHART = {
  accent: "#315EED",
  accentSoft: "#8FA6F2",
  info: "#0E7490",
  ok: "#15803D",
  warn: "#B45309",
  bad: "#B91C1C",
  grid: "#E5E0D4",
  tick: "#6F6F6F",
  tooltipBg: "#FFFFFF",
  tooltipBorder: "#E5E0D4",
} as const;