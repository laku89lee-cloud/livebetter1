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
    // Articles are written in English: mark them as such inside pages shown in another language,
    // so browsers can offer to translate them.
    const la = I18N.lang !== "en" ? ' lang="en"' : "";
    const cat = post.categories ? `<span class="tag">${esc(post.categories.name)}</span>` : "";
    const img = post.cover_image_url
      ? `<img src="${esc(post.cover_image_url)}" alt="" loading="lazy">`
      : `<div class="card-placeholder" aria-hidden="true"></div>`;
    return `
      <article class="card">
        <a class="card-media" href="article.html?slug=${encodeURIComponent(post.slug)}" tabindex="-1" aria-hidden="true">${img}</a>
        <div class="card-body">
          <div class="meta">${cat}<time datetime="${esc(post.published_at)}">${formatDate(post.published_at)}</time></div>
          <h3${la}><a href="article.html?slug=${encodeURIComponent(post.slug)}">${esc(post.title)}</a></h3>
          <p${la}>${esc(post.excerpt || "")}</p>
          <a class="read-more" href="article.html?slug=${encodeURIComponent(post.slug)}">${esc(I18N.t("common.readMore"))}</a>
        </div>
      </article>`;
  }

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

  function renderHeader(session, admin) {
    const el = document.getElementById("site-header");
    if (!el) return;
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
              ${link("about.html", t("nav.about"))}
              ${link("contact.html", t("nav.contact"))}
            </div>
            <div class="nav-actions">${right}</div>
          </nav>
        </div>
      </header>`;

    const toggle = el.querySelector(".nav-toggle");
    const nav = el.querySelector(".main-nav");
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open);
    });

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

  // Article page only: offer to translate the article for visitors whose browser is not English.
  //  - "No"  -> the whole site is shown in English from now on.
  //  - "Yes" -> the whole site uses the visitor's language, and the article is shown through
  //             Google's free page translator (works for any language, in any browser).
  // Translation needs the real https address of the site, so it does nothing while testing locally.
  function translatePrompt() {
    const inTranslator = /\.translate\.goog$/.test(location.hostname);
    if (inTranslator || I18N.browserLang === "en" || location.protocol !== "https:") return;
    const go = () => {
      const host = location.hostname.replace(/-/g, "--").replace(/\./g, "-") + ".translate.goog";
      const q = new URLSearchParams(location.search);
      q.set("_x_tr_sl", "en"); q.set("_x_tr_tl", I18N.browserLang); q.set("_x_tr_hl", I18N.browserLang);
      location.replace("https://" + host + location.pathname + "?" + q.toString());
    };
    if (I18N.choice === "yes") return go();
    if (I18N.choice === "no") return;
    const a = I18N.ask();
    const box = document.createElement("div");
    box.className = "translate-ask";
    box.setAttribute("role", "dialog");
    box.setAttribute("lang", I18N.lang);
    box.innerHTML = `<p>${esc(a.text)}</p><div><button class="btn btn-small" id="tr-yes" type="button">${esc(a.yes)}</button> <button class="btn btn-small btn-ghost" id="tr-no" type="button">${esc(a.no)}</button></div>`;
    document.body.appendChild(box);
    box.querySelector("#tr-yes").addEventListener("click", () => { I18N.setChoice("yes"); go(); });
    box.querySelector("#tr-no").addEventListener("click", () => { I18N.setChoice("no"); location.reload(); });
  }

  async function init() {
    if (S.LOGO_DARK) document.body.classList.add("has-dark-logo");
    // Menu and footer always carry the visitor's language, even on the article page
    // (whose page language is English so that browsers can offer to translate it).
    ["site-header", "site-footer"].forEach((id) => { const el = document.getElementById(id); if (el) el.lang = I18N.lang; });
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
    renderHeader(session, admin);
    return { db, session, admin, configured: true };
  }

  window.App = {
    init, db, esc, slugify, formatDate, notice, friendlyError,
    postCard, translatePrompt, POST_FIELDS, getSession, checkAdmin, config: S,
  };
})();
