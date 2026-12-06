export function formatDecimal(value: string, prefix = "", suffix = "") {
  const sign = value.startsWith("-") ? "−" : "";
  const [integer, fraction] = value.replace(/^-/, "").split(".");
  return `${sign}${prefix}${integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${fraction}${suffix}`;
}
