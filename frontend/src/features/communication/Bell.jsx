import { useState } from "react";
import { Bell as Icon } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { account } from "../../api/account";
import { useSession } from "../../context/Session";
export const root = "/me/communication";
export function useFeed(path, interval = false) {
  const { user } = useSession();
  return useQuery({
    queryKey: ["communication", user.id, path],
    queryFn: () => account(root + path),
    refetchInterval: interval,
    staleTime: 5000,
    retry: 1,
    gcTime: 0,
    refetchOnWindowFocus: "always",
  });
}
export function useActions() {
  const client = useQueryClient(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function send(path, value, after) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await account(root + path, value);
      await client.invalidateQueries({ queryKey: ["communication"] });
      after?.(result);
    } catch (e) {
      setError(e.message || "Check the connection and retry.");
    } finally {
      setBusy(false);
    }
  }
  return { send, busy, error };
}
export function Notice({ item, close }) {
  const { send, error, busy } = useActions(),
    go = useNavigate();
  function mark(action, cb) {
    send("/notifications", { action, id: item.id }, cb);
  }
  return (
    <div className="border-b py-2 break-words">
      <button
        type="button"
        disabled={busy}
        className="text-left"
        onClick={() =>
          mark("read", () => {
            close?.();
            go(item.link);
          })
        }
      >
        <small>
          {!item.seen && <b>● Unread · </b>}
          {item.category} · {new Date(item.created_at).toLocaleString()}
        </small>
        <br />
        <strong>{item.event}</strong>
        <br />
        View update →
      </button>
      {!close && (
        <div className="flex gap-4">
          {!item.seen && (
            <button
              disabled={busy}
              className="textlink"
              onClick={() => mark("read")}
            >
              Mark read
            </button>
          )}
          <button disabled={busy} onClick={() => mark("archive")}>
            Archive
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function Bell() {
  const { user } = useSession(),
    [open, set] = useState(false);
  const { data, isError, refetch } = useFeed("/notifications?bell=1", 30000);
  return (
    <div
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape") set(false);
      }}
    >
      <button
        className="flex gap-2 items-center"
        aria-label={"Notifications, " + (data?.total ?? "loading") + " unread"}
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        <Icon size={20} />
        {data?.total ?? "…"}
      </button>
      {open && (
        <section className="fixed top-20 right-4 z-30 sm:absolute sm:top-8 sm:right-0 p-4 bg-white border shadow-lg rounded-xl overflow-auto max-h-[65vh] w-[min(75vw,21rem)]">
          <h3>Recent notifications</h3>
          {isError ? (
            <button onClick={() => refetch()}>Retry loading</button>
          ) : !data ? (
            "Loading…"
          ) : data.items.length ? (
            data.items.map((n) => (
              <Notice key={n.id} item={n} close={() => set(false)} />
            ))
          ) : (
            "No notifications yet."
          )}
          <Link
            className="textlink block mt-2"
            to={"/" + user.role.toLowerCase() + "/notifications"}
            onClick={() => set(false)}
          >
            Notification centre →
          </Link>
        </section>
      )}
    </div>
  );
}
export function CommunicationLinks() {
  const { user } = useSession(),
    admin = user.role === "ADMIN",
    student = user.role === "STUDENT";
  const { data } = useFeed("/notifications?bell=1");
  return Object.entries({
    doubts: admin
      ? "Doubt Management"
      : student
        ? "My Doubts"
        : "Student Doubts",
    ...(admin
      ? {
          communication: "Communication Overview",
          "communication-reports": "Communication Reports",
        }
      : {
          chat:
            "Messages" +
            (data?.messages ? " (" + data.messages + " unread)" : ""),
        }),
    announcements: "Announcements",
    notifications: "Notifications",
    support: admin
      ? "Support Tickets"
      : student
        ? "Help and Support"
        : "My Support Tickets",
  }).map(([path, label]) => (
    <NavLink key={path} to={"/" + user.role.toLowerCase() + "/" + path}>
      {label}
    </NavLink>
  ));
}
