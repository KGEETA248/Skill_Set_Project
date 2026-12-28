import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { account } from "../../api/account";
import { useSession } from "../../context/Session";
const root = "/admin/payments/";
const money = (n) => "₹" + (Number(n) / 100).toFixed(2);
const date = (n) => (n ? new Date(n).toLocaleString() : "Immediate");
function local(n) {
  if (!n) return "";
  const d = new Date(n);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 19);
}
function useList(path) {
  const { user } = useSession();
  return useQuery({
    queryKey: ["private", user.id, path],
    queryFn: () => account(root + path),
    retry: false,
  });
}
function Pages({ page, set, size }) {
  return (
    <div className="row">
      <button
        className="textlink"
        disabled={page === 1}
        onClick={() => set(page - 1)}
      >
        Previous
      </button>
      Page {page}
      <button
        className="textlink"
        disabled={size !== 20}
        onClick={() => set(page + 1)}
      >
        Next
      </button>
    </div>
  );
}
function Events({ path }) {
  const [page, set] = useState(1);
  const q = useList(path + "page=" + page);
  return (
    <div className="stack" aria-live="polite">
      {q.error?.message ||
        (q.isPending
          ? "Loading…"
          : !q.data?.length
            ? "No recorded events on this page."
            : null)}
      {q.data?.map((x) =>
        x.outcome ? (
          <p key={x.id}>
            {date(x.recorded_at)} · {x.source} {x.reviewer} · {x.previous} →{" "}
            {x.current_state} · {x.outcome} · {x.mode} · {x.provider_id}{" "}
            {x.payment_id}
          </p>
        ) : (
          <p key={x.payment_id}>
            {date(x.confirmed_at)} · {x.payment_id} · Saved {money(x.saving)} ·
            Paid {money(x.amount)} · Returned {money(x.refunded)}
          </p>
        ),
      )}
      <Pages page={page} set={set} size={q.data?.length} />
    </div>
  );
}
export function History({ path, label }) {
  const [open, set] = useState(false);
  return (
    <div>
      <button
        className="textlink"
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {open ? "Hide " : "Show "}
        {label}
      </button>
      {open && <Events path={path} />}
    </div>
  );
}
export function Coupons() {
  const [page, set] = useState(1);
  const [filter, search] = useState("");
  const [item, edit] = useState(null);
  const [busy, wait] = useState(false);
  const [message, say] = useState("");
  const q = useList("coupons?page=" + page + filter);
  async function save(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    wait(true);
    say("");
    try {
      await account(root + "coupons", {
        course: f.course,
        code: f.code,
        paise: Math.round(Number(f.amount) * 100),
        start: f.start ? new Date(f.start).toISOString() : null,
        end: new Date(f.end).toISOString(),
        limit: f.limit ? Number(f.limit) : null,
        active: !!f.active,
        edit: !!item.code,
      });
      edit(null);
      say("Coupon saved.");
      await q.refetch();
    } catch (err) {
      say(err.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel stack break-words">
      <h2>Course coupons</h2>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          search("&" + new URLSearchParams(new FormData(e.currentTarget)));
          set(1);
        }}
      >
        <input
          name="search"
          aria-label="Code or course"
          placeholder="Code or course"
          maxLength={120}
        />
        <select name="active" aria-label="Activation">
          <option value="all">All</option>
          <option value="true">Enabled</option>
          <option value="false">Disabled</option>
        </select>
        <button className="textlink">Search</button>
      </form>
      {!item && (
        <button
          className="textlink"
          onClick={() => {
            say("");
            edit({});
          }}
        >
          Create coupon
        </button>
      )}
      {item && (
        <form className="stack" onSubmit={save}>
          <h3>{item.code ? "Edit coupon" : "New coupon"}</h3>
          <label>
            Course{" "}
            {item.code ? (
              <>
                {item.title}
                <input type="hidden" name="course" value={item.course_id} />
              </>
            ) : (
              <select name="course" required>
                <option value="">Select INR course</option>
                {q.data?.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} · {money(c.net)}
                  </option>
                ))}
              </select>
            )}
          </label>
          <label>
            Code{" "}
            <input
              required
              name="code"
              maxLength={32}
              readOnly={!!item.code}
              defaultValue={item.code}
            />
          </label>
          <label>
            Fixed discount (₹){" "}
            <input
              type="number"
              name="amount"
              step="0.01"
              min="0.01"
              required
              defaultValue={item.paise ? Number(item.paise) / 100 : ""}
            />
          </label>
          <label>
            Start (local, optional){" "}
            <input
              type="datetime-local"
              name="start"
              step="1"
              defaultValue={local(item.starts_at)}
            />
          </label>
          <label>
            Expiry (local){" "}
            <input
              type="datetime-local"
              name="end"
              step="1"
              required
              defaultValue={local(item.expires_at)}
            />
          </label>
          <label>
            Usage limit (blank for unlimited){" "}
            <input
              type="number"
              name="limit"
              min="1"
              defaultValue={item.usage_limit ?? ""}
            />
          </label>
          <label>
            <input
              type="checkbox"
              name="active"
              defaultChecked={item.active ?? true}
            />{" "}
            Enabled
          </label>
          <div className="row">
            <button disabled={busy} className="textlink">
              Save coupon
            </button>
            <button
              type="button"
              disabled={busy}
              className="textlink"
              onClick={() => edit(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      <p role="status">
        {q.error?.message || (q.isPending ? "Loading…" : message)}
      </p>
      {q.data?.rows.length === 0 && <p>No matching coupons.</p>}
      {q.data?.rows.map((x) => (
        <article className="stack" key={x.course_id + x.code}>
          <strong>
            {x.code} · {x.title} · {money(x.paise)} ·{" "}
            {x.active ? "Enabled" : "Disabled"}
          </strong>
          <p>
            {date(x.starts_at)} – {date(x.expires_at)} · {x.redeemed} redeemed ·{" "}
            {x.held} held · Limit {x.usage_limit ?? "unlimited"}
          </p>
          <button
            className="textlink"
            disabled={!!item}
            onClick={() => {
              say("");
              edit(x);
            }}
          >
            Edit {x.code}
          </button>
          <History
            label="redemptions"
            path={"redemptions?course=" + x.course_id + "&code=" + x.code + "&"}
          />
        </article>
      ))}
      <Pages page={page} set={set} size={q.data?.rows.length} />
    </section>
  );
}
