// =====================================================================
//  Shared code used by every page: Supabase connection, header, footer
//  and a few small helper functions.
// =====================================================================
(function () {
  const S = window.SITE;
  const configured = /^https?:\/\//.test(S.SUPABASE_URL);
  const db = configured
    ? window.supabase.createClient(S.SUPABASE_URL, S.SUPABASE_ANON_KEY)
    : null;

  // ---------- helpers ----------
  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function slugify(text) {
    return String(text)
      .toLowerCase()
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
  }

  function formatDate(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString(window.I18N.locale, {
      day: "numeric", month: "long", year: "numeric",
    });
  }

  // Show a message inside an element: type is "error", "success" or "info"
  function notice(el, type, message) {
    if (!el) return;
    el.className = "notice notice-" + type;
    el.textContent = message;
    el.hidden = !message;
  }

  // Turns common technical errors into a message in the visitor's language.
  // Anything else is shown as received.
  function friendlyError(error) {
    if (!error) return "";
    const m = error.message || String(error);
    const t = I18N.t;
    if (/Failed to fetch|NetworkError/i.test(m)) return t("err.network");
    if (/rate limit|too many/i.test(m)) return t("err.rate");
    if (/already registered|already exists/i.test(m)) return t("err.exists");
    if (/password should be|weak password|password is too/i.test(m)) return t("err.weak");
    return m;
  }

  // HTML for one article card (used on Home and Blog pages)
  function postCard(post) {
    const cat = post.categories ? `<span class="tag">${esc(post.categories.name)}</span>` : "";
    const img = post.cover_image_url
      ? `<img src="${esc(post.cover_image_url)}" alt="" loading="lazy">`
      : `<div class="card-placeholder" aria-hidden="true"></div>`;
    return `
      <article class="card">
        <a class="card-media" href="article.html?slug=${encodeURIComponent(post.slug)}" tabindex="-1" aria-hidden="true">${img}</a>
        <div class="card-body">
          <div class="meta">${cat}<time datetime="${esc(post.published_at)}">${formatDate(post.published_at)}</time></div>
          <h3><a href="article.html?slug=${encodeURIComponent(post.slug)}">${esc(post.title)}</a></h3>
          <p>${esc(post.excerpt || "")}</p>
          <a class="read-more" href="article.html?slug=${encodeURIComponent(post.slug)}">${esc(I18N.t("common.readMore"))}</a>
        </div>
      </article>`;
  }

  // ---------- guides ----------
  function formatPrice(cents) {
    if (!cents) return I18N.t("guides.free");
    try { return new Intl.NumberFormat("en-GB", { style: "currency", currency: S.CURRENCY || "EUR" }).format(cents / 100); }
    catch (e) { return (cents / 100).toFixed(2); }
  }

  // The cover of a guide: its image, or (when there is none) a simple book-style cover made from the title
  function guideCover(g) {
    const inner = g.cover_image_url
      ? `<img src="${esc(g.cover_image_url)}" alt="" loading="lazy">`
      : `<div class="book-title"><span>${esc(g.title)}</span></div>`;
    return `<div class="guide-cover">${inner}</div>`;
  }

  function guideCard(g) {
    const href = `guide.html?slug=${encodeURIComponent(g.slug)}`;
    return `
      <article class="card guide-card">
        <a class="guide-card-media" href="${href}" tabindex="-1" aria-hidden="true">${guideCover(g)}</a>
        <div class="card-body">
          <div class="meta"><span class="tag${g.price_cents ? "" : " tag-free"}">${esc(formatPrice(g.price_cents))}</span></div>
          <h3><a href="${href}">${esc(g.title)}</a></h3>
          <p>${esc(g.summary || "")}</p>
          <a class="read-more" href="${href}">${esc(I18N.t("guides.view"))}</a>
        </div>
      </article>`;
  }

  const GUIDE_FIELDS = "id,title,slug,summary,cover_image_url,price_cents,published_at";
  const POST_FIELDS = "id,title,slug,excerpt,cover_image_url,published_at,categories(name,slug)";

  // ---------- auth helpers ----------
  async function getSession() {
    if (!db) return null;
    const { data } = await db.auth.getSession();
    return data.session;
  }

  async function checkAdmin() {
    if (!db) return false;
    const { data, error } = await db.rpc("is_admin");
    return !error && data === true;
  }

  // ---------- header & footer ----------
  // If LOGO_DARK is set in config.js, visitors in dark mode get that version.
  function logoImg(cls, alwaysDark) {
    const img = (src) => `<img class="${cls}" src="${esc(src)}" alt="${esc(S.NAME)}">`;
    if (!S.LOGO_DARK) return img(S.LOGO);
    if (alwaysDark) return img(S.LOGO_DARK);
    return `<picture><source media="(prefers-color-scheme: dark)" srcset="${esc(S.LOGO_DARK)}">${img(S.LOGO)}</picture>`;
  }

  // The pages already contain the logged-out header and the footer as plain HTML (so a translated
  // page gets them translated straight away). The code below only draws them when missing,
  // or when the visitor is logged in and the buttons on the right must change.
  function bindHeader(el) {
    const toggle = el.querySelector(".nav-toggle");
    const nav = el.querySelector(".main-nav");
    if (!toggle || !nav) return;
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open);
    });
  }

  // The baked-in header/footer carry the default name and logo; adjust them to config.js if you changed those.
  function syncBrand(el) {
    el.querySelectorAll("img.brand-logo, img.footer-logo").forEach((img) => {
      if (img.getAttribute("src") !== S.LOGO) img.setAttribute("src", S.LOGO);
      if (img.getAttribute("alt") !== S.NAME) img.setAttribute("alt", S.NAME);
    });
    const home = el.querySelector("a.brand[aria-label]");
    const label = I18N.t("nav.homeAria", { name: S.NAME });
    if (home && home.getAttribute("aria-label") !== label) home.setAttribute("aria-label", label);
  }

  function renderHeader(session, admin) {
    const el = document.getElementById("site-header");
    if (!el) return;
    if (!session && !S.LOGO_DARK && el.querySelector(".site-header")) { syncBrand(el); bindHeader(el); return; }
    const page = location.pathname.split("/").pop() || "index.html";
    const link = (href, label) =>
      `<a href="${href}"${page === href || (href === "index.html" && page === "") ? ' class="active" aria-current="page"' : ""}>${label}</a>`;

    const t = I18N.t;
    const right = session
      ? `${admin ? `<a href="admin.html" class="btn btn-small btn-ghost">${t("nav.admin")}</a>` : ""}
         <a href="account.html" class="btn btn-small btn-ghost">${t("nav.account")}</a>
         <button type="button" class="btn btn-small" id="logout-btn">${t("nav.logout")}</button>`
      : `<a href="login.html" class="btn btn-small btn-ghost">${t("nav.login")}</a>
         <a href="signup.html" class="btn btn-small">${t("nav.signup")}</a>`;

    el.innerHTML = `
      <header class="site-header">
        <div class="container header-inner">
          <a class="brand" href="index.html" aria-label="${esc(t("nav.homeAria", { name: S.NAME }))}">${logoImg("brand-logo")}</a>
          <button class="nav-toggle" type="button" aria-label="${esc(t("nav.menu"))}" aria-expanded="false" aria-controls="main-nav">
            <span></span><span></span><span></span>
          </button>
          <nav id="main-nav" class="main-nav">
            <div class="nav-links">
              ${link("index.html", t("nav.home"))}
              ${link("blog.html", t("nav.blog"))}
              ${link("guides.html", t("nav.guides"))}
              ${link("about.html", t("nav.about"))}
              ${link("contact.html", t("nav.contact"))}
            </div>
            <div class="nav-actions">${right}</div>
          </nav>
        </div>
      </header>`;

    bindHeader(el);

    const logout = document.getElementById("logout-btn");
    if (logout) {
      logout.addEventListener("click", async () => {
        await db.auth.signOut();
        location.href = "index.html";
      });
    }
  }

  function renderFooter() {
    const el = document.getElementById("site-footer");
    if (!el) return;
    if (!S.LOGO_DARK && el.querySelector(".site-footer")) {    // already in the page: only keep name, logo and year up to date
      syncBrand(el);
      const small = el.querySelector(".footer-bottom small");
      const text = I18N.t("footer.rights", { year: new Date().getFullYear(), name: S.NAME });
      if (small && small.textContent !== text) small.textContent = text;
      return;
    }
    const t = I18N.t;
    el.innerHTML = `
      <footer class="site-footer">
        <div class="container footer-grid">
          <div>
            <a class="brand" href="index.html">${logoImg("footer-logo", true)}</a>
            <p class="footer-tagline">${esc(t("footer.tagline"))}</p>
          </div>
          <div>
            <h4>${t("footer.explore")}</h4>
            <ul>
              <li><a href="index.html">${t("nav.home")}</a></li>
              <li><a href="blog.html">${t("nav.blog")}</a></li>
              <li><a href="guides.html">${t("nav.guides")}</a></li>
              <li><a href="about.html">${t("nav.about")}</a></li>
              <li><a href="contact.html">${t("nav.contact")}</a></li>
            </ul>
          </div>
          <div>
            <h4>${t("footer.account")}</h4>
            <ul>
              <li><a href="signup.html">${t("nav.signup")}</a></li>
              <li><a href="login.html">${t("nav.login")}</a></li>
              <li><a href="account.html">${t("footer.newsletter")}</a></li>
            </ul>
          </div>
        </div>
        <div class="container footer-bottom">
          <p class="footer-note">${esc(t("footer.affiliate"))}</p>
          <small>${esc(t("footer.rights", { year: new Date().getFullYear(), name: S.NAME }))}</small>
        </div>
      </footer>`;
  }

  function showSetupWarning() {
    const main = document.querySelector("main");
    if (!main) return;
    const bar = document.createElement("div");
    bar.className = "setup-warning";
    bar.innerHTML = I18N.t("setup.warning");
    main.prepend(bar);
  }

  // ---------- start-up ----------
  // Each page calls App.init() once. It draws the header and footer and
  // returns { db, session, admin } for the page's own code to use.
  // Sets the browser-tab title and search description from the page's
  // data-title / data-desc keys (see the <body> tag of each page).
  function applyPageMeta() {
    const b = document.body;
    if (b.dataset.title !== undefined) {
      document.title = b.dataset.title ? I18N.t(b.dataset.title) + " | " + S.NAME : S.NAME;
    }
    const d = document.querySelector('meta[name="description"]');
    if (d && b.dataset.desc) d.setAttribute("content", I18N.t(b.dataset.desc));
  }

  // On the translated copy, remove Google's toolbar as soon as it appears.
  function hideGoogleBar() {
    if (!/\.translate\.goog$/.test(location.hostname)) return;
    const kill = () => document.querySelectorAll("#gt-nvframe, .goog-te-banner-frame, body > .skiptranslate").forEach((e) => e.remove());
    kill();
    new MutationObserver(kill).observe(document.documentElement, { childList: true, subtree: true });
  }

  async function init() {
    hideGoogleBar();
    if (window.__redirecting) return new Promise(() => {});   // already leaving for the translated copy (see the top of each page)
    if (S.LOGO_DARK) document.body.classList.add("has-dark-logo");
    // "Skip to content" link for keyboard and screen-reader users
    const main = document.querySelector("main");
    if (main && !document.querySelector(".skip-link")) {
      main.id = "main";
      const skip = document.createElement("a");
      skip.className = "skip-link"; skip.href = "#main"; skip.textContent = I18N.t("nav.skip");
      document.body.prepend(skip);
    }
    renderFooter();
    renderHeader(null, false);
    I18N.apply(document);
    applyPageMeta();
    if (!configured) {
      showSetupWarning();
      return { db: null, session: null, admin: false, configured: false };
    }
    const session = await getSession();
    let admin = false;
    if (session) admin = await checkAdmin();
    if (session) renderHeader(session, admin);
    return { db, session, admin, configured: true };
  }

  // Where to go after logging in or signing up: the page the visitor came from (?next=guide.html?slug=x), else the account page.
  function nextUrl(fallback) {
    const n = new URLSearchParams(location.search).get("next") || "";
    return /^[a-z-]+\.html(\?[A-Za-z0-9_=&%.-]*)?$/.test(n) ? n : (fallback || "account.html");
  }

  window.App = {
    nextUrl,
    init, db, esc, slugify, formatDate, notice, friendlyError,
    postCard, guideCard, guideCover, formatPrice, GUIDE_FIELDS, POST_FIELDS, getSession, checkAdmin, config: S,
  };
})();
