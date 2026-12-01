export function formatChartValue(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function formatAxisValue(value: number) {
  const nearest = Math.round(value);
  return formatChartValue(Math.abs(value - nearest) < 0.05 ? nearest : value);
}
