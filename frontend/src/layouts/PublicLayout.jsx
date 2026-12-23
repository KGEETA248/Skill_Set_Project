import { useSession } from "../context/Session";
import { destination } from "../api/account";
import {
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
} from "react-router-dom";
import { useState, useRef, useEffect } from "react";
import { Search, Menu, X } from "lucide-react";
import { useCatalogue } from "../features/public/catalogue";
const links = [
  ["/", "Home"],
  ["/about", "About Us"],
  ["/courses", "Courses"],
  ["/faculty", "Our Faculty"],
  ["/faq", "FAQ"],
  ["/contact", "Contact Us"],
];
function Brand() {
  return (
    <Link to="/" className="brand">
      <span className="mark" />
      Skill Set
    </Link>
  );
}
function Header() {
  const { user } = useSession();
  const [open, set] = useState(false);
  const toggle = useRef();
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          set(false);
          toggle.current.focus();
        }
      }}
      onClick={(e) => {
        if (e.target.closest("a")) set(false);
      }}
    >
      <div className="wrap bar">
        <Brand />
        <button
          className="hamburger"
          ref={toggle}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="navigation"
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav id="navigation" className={open ? "open" : ""} aria-label="Main">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to}>
              {label}
            </NavLink>
          ))}
          <Link aria-label="Search courses" to="/courses?search=1">
            <Search />
          </Link>
          {user ? (
            <Link className="btn" to={destination(user)}>
              {user.mustChange ? "Change password" : "Dashboard"}
            </Link>
          ) : (
            <>
              <Link className="login" to="/login">
                Login
              </Link>
              <Link className="btn" to="/register">
                Register
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
function Footer() {
  const { courses } = useCatalogue();
  return (
    <footer>
      <div className="wrap">
        <div className="foot">
          <div>
            <Brand />
            <p>
              Recorded tutorials and practical exercises for building software
              skills.
            </p>
          </div>
          <div>
            <b>Quick links</b>
            {links.slice(0, 4).map(([to, label]) => (
              <Link key={to} to={to}>
                {label}
              </Link>
            ))}
          </div>
          <div>
            <b>Courses</b>
            {courses.slice(0, 6).map((c) => (
              <Link key={c.slug} to={"/courses/" + c.slug}>
                {c.title}
              </Link>
            ))}
          </div>
          <div>
            <b>Support</b>
            <Link to="/faq">FAQ</Link>
            <Link to="/enquiry">Course enquiry</Link>
            <Link to="/contact">Contact Us</Link>
          </div>
        </div>
        <div className="row copyright">
          <span>© {new Date().getFullYear()} Skill Set</span>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/terms">Terms and Conditions</Link>
          <Link to="/refund-policy">Refund Policy</Link>
        </div>
      </div>
    </footer>
  );
}
export default function PublicLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title =
      (document.querySelector("h1")?.innerText.replace(/\n/g, " ") || "Home") +
      " | Skill Set";
    if (!new URLSearchParams(window.location.search).has("search"))
      document.getElementById("main")?.focus({ preventScroll: true });
  }, [pathname]);
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header key={pathname} />
      <main id="main" tabIndex="-1">
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </>
  );
}
