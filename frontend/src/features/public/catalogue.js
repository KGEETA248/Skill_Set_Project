import { useQuery } from "@tanstack/react-query";
import { get } from "../../api/httpClient";
export function useCatalogue() {
  const q = useQuery({
    queryKey: ["catalogue"],
    queryFn: () => get("/public/catalogue"),
    retry: false,
    refetchOnMount: "always",
  });
  return {
    courses: [],
    categories: [],
    faculty: [],
    ...(!q.error ? q.data : {}),
    loading: q.isPending,
    error: q.error,
    refresh: q.refetch,
  };
}
export const decimals = (currency) =>
  new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
    .maximumFractionDigits;
export const amount = (value, currency) =>
  (value / 10 ** decimals(currency)).toFixed(decimals(currency));
export const money = (c) =>
  c.currency + " " + amount(c.fee - c.discount, c.currency);
export function minor(value, currency) {
  const [units, fraction = ""] = String(value || "0").split(".");
  const places = decimals(currency);
  if (!/^\d+(\.\d+)?$/.test(String(value || 0)) || fraction.length > places)
    throw Error(
      "Use up to " + places + " decimal places for " + currency + ".",
    );
  const n = Number(units + fraction.padEnd(places, "0"));
  if (!Number.isSafeInteger(n) || n > 999999999999)
    throw Error("Amount is too large.");
  return n;
}
