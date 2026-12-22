import { useQuery } from "@tanstack/react-query";
import { get } from "../api/httpClient.js";
async function check() {
  const live = await get("/health/live");
  if (live?.status !== "live") throw new Error("Invalid response");
  try {
    const ready = await get("/health/ready");
    if (ready?.status === "ready" && ready.database === "connected")
      return "API online · Database connected";
  } catch (error) {
    if (error.message === "DATABASE_UNAVAILABLE")
      return "API online · Database unavailable";
  }
  return "API online · Database check inconclusive";
}
export default function App() {
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["health"],
    queryFn: check,
    enabled: false,
    retry: false,
  });
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-12">
      <section className="w-full max-w-lg">
        <div className="flex items-center gap-4 font-mono text-xs tracking-widest text-teal-800">
          <span className="mark" aria-hidden="true" />
          PHASE 00 <span className="h-px grow bg-teal-900/20" /> DEVELOPMENT
        </div>
        <h1 className="mt-10 text-6xl font-bold tracking-tighter sm:text-8xl">
          {import.meta.env.VITE_APP_NAME || "Skill Set"}
        </h1>
        <p className="mt-4 text-xl tracking-tight">
          Project Foundation Initialized
        </p>
        <div className="mt-12 flex flex-wrap items-center gap-4 border-t border-teal-900/20 pt-6">
          <button
            className="cursor-pointer rounded-lg bg-teal-900 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-4 disabled:opacity-60"
            disabled={isFetching}
            onClick={() => refetch()}
          >
            Check connection
          </button>
          <p role="status" className="text-sm">
            {isFetching
              ? "Checking…"
              : isError
                ? "API check failed"
                : data || "Not checked yet"}
          </p>
        </div>
      </section>
    </main>
  );
}
