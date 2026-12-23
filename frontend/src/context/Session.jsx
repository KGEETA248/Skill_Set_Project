import { createContext, useContext, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Outlet, useNavigate } from "react-router-dom";
import { account } from "../api/account";
const Session = createContext(null);
export const useSession = () => useContext(Session);
export function SessionProvider() {
  const cache = useQueryClient();
  const lastUser = useRef(null);
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      try {
        return await account("/auth/me");
      } catch (error) {
        if (error.status === 401) return null;
        throw error;
      }
    },
    retry: false,
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
  });
  useEffect(() => {
    if (
      !query.data ||
      query.isError ||
      (lastUser.current && lastUser.current !== query.data.id)
    )
      cache.removeQueries({ queryKey: ["private"] });
    lastUser.current = query.data?.id;
  }, [query.data, query.isError, cache]);
  function replace(user) {
    cache.cancelQueries({ queryKey: ["session"] });
    cache.removeQueries({ predicate: (q) => q.queryKey[0] !== "session" });
    cache.setQueryData(["session"], user);
  }
  async function logout() {
    await account("/auth/logout", {});
    replace(null);
    navigate("/login", { replace: true, state: { message: "Signed out." } });
  }
  return (
    <Session.Provider
      value={{
        user: query.isError ? null : query.data,
        loading: query.isPending,
        error: query.error,
        replace,
        logout,
        refresh: query.refetch,
      }}
    >
      <Outlet />
    </Session.Provider>
  );
}
