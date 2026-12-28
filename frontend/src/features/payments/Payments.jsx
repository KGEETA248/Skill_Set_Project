import { lazy, Suspense } from "react";
const Progress = lazy(() =>
  import("../completion/Awards").then((m) => ({ default: m.Progress })),
);
import { Summary } from "../learning/Learn";
import { useState, useRef } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { account } from "../../api/account";
import { useSession } from "../../context/Session";
import { amount } from "../public/catalogue";

let loading;
function sdk() {
  if (window.Razorpay) return Promise.resolve();
  return (loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(Error("Checkout unavailable. Retry later."));
    };
    document.head.append(script);
  }));
}
const money = (n) => "INR " + amount(n, "INR");
const date = (n) => new Date(n).toLocaleString();
const banner = (
  <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950">
    <strong>Razorpay · Test Mode</strong> · Simulated payments only. Excluded
    from revenue.
  </p>
);
export function Checkout() {
  const { slug } = useParams();
  return <Purchase key={slug} slug={slug} />;
}
function Purchase({ slug }) {
  const { user } = useSession();
  const [coupon, setCoupon] = useState("");
  const [code, apply] = useState("");
  const [message, say] = useState("");
  const [busy, set] = useState(false);
  const lock = useRef(false);
  const navigate = useNavigate();
  const client = useQueryClient();
  const q = useQuery({
    queryKey: ["private", user.id, "quote", slug, code],
    queryFn: () => account("/student/checkout/quote", { slug, coupon: code }),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const item = q.data;
  function finish(message) {
    lock.current = false;
    set(false);
    say(message);
  }
  function success() {
    client.invalidateQueries({
      queryKey: ["private", user.id, "/student/payments"],
    });
    navigate("/student/courses", {
      state: {
        message:
          "Test payment verified. Check enrollment in My Courses or Payment History.",
      },
    });
  }
  async function pay() {
    if (lock.current) return;
    lock.current = true;
    set(true);
    say("");
    try {
      await sdk();
      const order = await account("/student/checkout", {
        slug,
        coupon: code,
        expected: item.amount,
      });
      if (order.paid) return success();
      let verifying = false,
        failed = false;
      const checkout = new window.Razorpay({
        ...order,
        name: "Skill Set · Test Mode",
        description: item.title,
        config: {
          display: {
            blocks: {
              banks: {
                name: "Netbanking",
                instruments: [{ method: "netbanking" }],
              },
            },
            sequence: ["block.banks"],
            preferences: { show_default_blocks: false },
          },
        },
        retry: { enabled: false },
        modal: {
          ondismiss: () => {
            if (!verifying)
              finish(
                failed
                  ? "Payment failed. Check history before retrying."
                  : "Checkout closed. Check payment history before retrying.",
              );
          },
        },
        handler: async ({
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
        }) => {
          verifying = true;
          say("Verifying capture…");
          try {
            await account("/student/payments/verify", {
              razorpay_order_id,
              razorpay_payment_id,
              razorpay_signature,
            });
            success();
          } catch (e) {
            finish(e.message + " Use Check status in Payment History.");
          }
        },
      });
      checkout.on("payment.failed", () => {
        failed = true;
        finish("Payment failed. Check history before retrying.");
      });
      checkout.open();
    } catch (e) {
      finish(e.message);
    }
  }
  return (
    <>
      <h1>Course checkout</h1>
      {banner}
      <section className="panel stack max-w-xl">
        <h2>{item?.title || "Review your order"}</h2>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            say("");
            const next = coupon.trim().toUpperCase();
            if (next === code) q.refetch();
            else apply(next);
          }}
        >
          <label>
            Course coupon (optional)
            <input
              disabled={busy}
              maxLength={32}
              value={coupon}
              onChange={(e) => setCoupon(e.target.value)}
            />
          </label>
          <button className="textlink" disabled={busy}>
            Apply
          </button>
        </form>
        {q.isFetching && <p>Checking price and availability…</p>}
        {q.error ? (
          <p role="alert">{q.error.message}</p>
        ) : (
          item && (
            <>
              <p>Available batch · {item.batch}</p>
              <dl className="stack">
                {[
                  ["Course fee", item.fee],
                  ["Course discount", item.discount],
                  ["Coupon · " + (item.coupon || "None"), item.saving],
                  ["Total payable", item.amount],
                ].map(([label, value]) => (
                  <div
                    className="row justify-between border-b pb-2"
                    key={label}
                  >
                    <dt>{label}</dt>
                    <dd>
                      <strong>{money(value)}</strong>
                    </dd>
                  </div>
                ))}
              </dl>
              <p>
                Full payment only. Your first order reserves the seat and fixes
                the coupon.
              </p>
              <button
                className="btn disabled:opacity-50"
                disabled={
                  busy || q.isFetching || coupon.trim().toUpperCase() !== code
                }
                onClick={pay}
              >
                {busy ? "Processing…" : "Pay Now · " + money(item.amount)}
              </button>
            </>
          )
        )}
        <p role="status">{message}</p>
        <Link className="textlink" to="/student/payments">
          Payment History →
        </Link>
      </section>
    </>
  );
}

const Coupons = lazy(() =>
  import("./Controls").then((m) => ({ default: m.Coupons })),
);
const History = lazy(() =>
  import("./Controls").then((m) => ({ default: m.History })),
);
export function Ledger({ admin = false, courses = false }) {
  const { user } = useSession();
  const [page, setPage] = useState(1);
  const path = admin ? "/admin/payments?page=" + page : "/student/payments";
  const q = useQuery({
    queryKey: ["private", user.id, path],
    queryFn: () => account(path),
    retry: false,
    refetchOnMount: "always",
  });
  const [message, say] = useState("");
  const [busy, set] = useState(false);
  async function refresh(id) {
    set(true);
    say("");
    try {
      const result = await account(
        admin ? "/admin/payments/reconcile" : "/student/payments/reconcile",
        { id },
      );
      await q.refetch();
      say(
        result.paid
          ? "Verified payment record refreshed."
          : admin
            ? "No capture found. Review the order history."
            : "No capture found. Resume checkout from the course page.",
      );
    } catch (e) {
      if (admin) await q.refetch();
      say(e.message);
    } finally {
      set(false);
    }
  }
  const rows = q.data?.filter((r) => !courses || r.valid_until);
  return (
    <>
      <h1>
        {courses
          ? "My Courses"
          : admin
            ? "Student payments"
            : "Payment History"}
      </h1>
      {banner}
      <p role="status">
        {q.error?.message || (q.isPending ? "Loading…" : message)}
      </p>
      {admin && (
        <>
          <Suspense fallback={<p>Loading coupons…</p>}>
            <Coupons />
          </Suspense>
          <h2>Payment reconciliation</h2>
          <p>
            Failed attempts and reviews are recorded from Phase 13 onward.
            Earlier history is unavailable.
          </p>
          <div className="row">
            <button
              className="textlink"
              disabled={page === 1 || busy}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            Page {page}
            <button
              className="textlink"
              disabled={rows?.length !== 25 || busy}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
      {!rows?.length && !q.isPending && !q.error && <p>No records yet.</p>}
      {rows?.map((r) => (
        <article className="panel stack break-words" key={r.id}>
          <div className="row">
            <h2>{r.title}</h2>
            <strong>{r.enrollment}</strong>
          </div>
          {admin && (
            <p>
              {r.full_name} · Student ID {r.student_id}
            </p>
          )}
          {r.valid_until && (
            <div className="stack">
              <p>Access until {date(r.valid_until)}</p>
              {r.batch ? (
                <p>
                  <strong>{r.batch.name}</strong> · {r.batch.starts} to{" "}
                  {r.batch.ends} · {r.batch.status}
                </p>
              ) : (
                <p>Batch allocation pending</p>
              )}
            </div>
          )}
          {courses && r.valid_until && (
            <Suspense fallback="Loading…">
              <Progress id={r.id} />
            </Suspense>
          )}
          {courses && r.enrollment === "Active" && <Summary order={r.id} />}
          {!courses && (
            <>
              <p>
                <strong>
                  {money(r.amount)} · {r.status}
                </strong>{" "}
                {Number(r.refunded) > 0 && " · Returned " + money(r.refunded)}
              </p>
              <p>
                {r.confirmed_at
                  ? "Verified " + date(r.confirmed_at)
                  : "Reserved " + date(r.created_at)}{" "}
                · {r.payment_id || r.provider_id || r.id}
              </p>
              <p>
                {r.reservation} · {r.mode}
                {r.expires_at &&
                  !r.payment_id &&
                  " · Due " + date(r.expires_at)}
              </p>
              {admin && (
                <>
                  <p>
                    Recorded failures since Phase 13 · {r.failed}{" "}
                    {r.latest && " · " + r.latest}
                  </p>
                  <button
                    className="textlink"
                    disabled={busy}
                    onClick={() => refresh(r.id)}
                  >
                    Reconcile with Razorpay
                  </button>
                  <Suspense fallback={<p>Loading…</p>}>
                    <History
                      label="review history"
                      path={"reviews/" + r.id + "?"}
                    />
                  </Suspense>
                </>
              )}
              {r.coupon && <p>Coupon · {r.coupon}</p>}
              {!admin && (
                <div className="row">
                  <button
                    className="textlink"
                    disabled={busy}
                    onClick={() => refresh(r.id)}
                  >
                    Check status
                  </button>
                  {r.documents?.map((kind) => (
                    <a
                      className="textlink"
                      key={kind}
                      href={
                        (import.meta.env.VITE_API_BASE_URL || "/api/v1") +
                        path +
                        "/" +
                        r.id +
                        "/" +
                        kind
                      }
                      download
                    >
                      Download {kind}
                    </a>
                  ))}
                </div>
              )}
            </>
          )}
        </article>
      ))}
      {!admin && (
        <Link className="textlink" to="/courses">
          Explore Courses →
        </Link>
      )}
    </>
  );
}
