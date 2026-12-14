// =====================================================================
//  TEXTS
//  The whole site is written in English. Visitors whose browser is in
//  another language are asked at the top of every page whether they want
//  the page translated (see translatePrompt in app.js).
//  To change a wording, edit the line for it below.
// =====================================================================
(function () {

  const DICT = {
    // ------------------------------------------------------------ English
    en: {
      "nav.home": "Home", "nav.blog": "Blog", "nav.about": "About", "nav.contact": "Contact",
      "nav.login": "Log in", "nav.signup": "Sign up", "nav.account": "My account", "nav.admin": "Admin",
      "nav.logout": "Log out", "nav.menu": "Menu", "nav.homeAria": "{name} - home",
      "footer.explore": "Explore", "footer.account": "Your account", "footer.newsletter": "Newsletter settings",
      "footer.rights": "© {year} {name}. All rights reserved.", "footer.tagline": "Thoughtful articles, written with care.",
      "setup.warning": "<strong>Almost there:</strong> the site is not connected to Supabase yet. Open <code>js/config.js</code> and paste your project URL and anon key (see the setup guide).",
      "common.readMore": "Read article →", "common.notConnected": "The site is not connected to Supabase yet.",
      "home.desc": "A modern blog with thoughtful articles.",
      "home.eyebrow": "Welcome", "home.h1": "Ideas worth reading, shared with care.",
      "home.lead": "Insights, guides and stories written to be useful and a pleasure to read. Explore the latest articles, all free to read.",
      "home.read": "Read the blog", "home.about": "About us", "home.latestEyebrow": "Fresh from the blog",
      "home.latestTitle": "Latest articles", "home.viewAll": "View all articles →", "home.ctaEyebrow": "Stay in touch",
      "home.ctaTitle": "Create your free account",
      "home.ctaLead": "Join the community and, if you like, subscribe to the newsletter to hear about new articles first.",
      "home.ctaBtn": "Sign up",
      "list.loading": "Loading articles…", "list.none": "No articles yet. Check back soon!",
      "list.noneHere": "No articles here yet. Check back soon!", "list.error": "Sorry, articles could not be loaded right now.",
      "list.notConnected": "Articles will appear here once the site is connected to Supabase.",
      "blog.title": "Blog", "blog.desc": "Read all published articles.", "blog.eyebrow": "Blog", "blog.h1": "All articles",
      "blog.lead": "Free to read, no account needed.", "blog.all": "All", "blog.filter": "Filter by category",
      "blog.more": "Load more articles",
      "article.title": "Article", "article.back": "← All articles", "article.loading": "Loading article…",
      "article.nfTitle": "Article not found", "article.nfText": "This article does not exist or is no longer available.",
      "article.nfBtn": "Back to the blog",
      "article.draft": "<strong>Draft preview.</strong> Only you can see this article. It is not published yet.",
      "about.title": "About", "about.desc": "Learn more about us and what we write about.", "about.eyebrow": "About",
      "about.h1": "The story behind the blog", "about.lead": "Tell your visitors who you are, what you write about and why it matters.",
      "about.p1": "This is the place to introduce yourself or your brand. Explain what inspired you to start writing, who the blog is for and what readers can expect to find here.",
      "about.p2": "To change this text, open js/i18n.js and edit the lines that start with about. in each language.",
      "about.valuesTitle": "What we stand for",
      "about.v1t": "Clarity", "about.v1d": "Articles that are easy to follow and respect your time.",
      "about.v2t": "Quality", "about.v2d": "Carefully researched and written, never rushed.",
      "about.v3t": "Openness", "about.v3d": "Every article is free to read for everyone.",
      "contact.title": "Contact", "contact.desc": "Get in touch with us.", "contact.eyebrow": "Contact", "contact.h1": "Get in touch",
      "contact.lead": "Questions, ideas or feedback? Send a message and we will reply as soon as we can.",
      "contact.mail": "Prefer email? Write to", "contact.name": "Your name", "contact.email": "Your email",
      "contact.message": "Message", "contact.send": "Send message", "contact.errFill": "Please fill in all fields.",
      "contact.errEmail": "Please enter a valid email address.", "contact.errSend": "Sorry, your message could not be sent.",
      "contact.ok": "Thank you! Your message has been sent.", "contact.honey": "Leave empty",
      "signup.title": "Sign up", "signup.desc": "Create your free account.", "signup.h1": "Create your account",
      "signup.sub": "Free, and only takes a minute.", "signup.username": "Username",
      "signup.usernameHint": "3–30 characters: letters, numbers and underscores.", "signup.email": "Email",
      "signup.password": "Password", "signup.passwordHint": "At least 8 characters.",
      "signup.newsletter": "Yes, I would like to receive the newsletter (optional). You can unsubscribe at any time from your account.",
      "signup.submit": "Create account", "signup.have": "Already have an account?", "signup.haveLink": "Log in",
      "signup.errUsername": "Username must be 3-30 characters: letters, numbers and underscores only.",
      "signup.errPassword": "Your password must be at least 8 characters.", "signup.creating": "Creating your account...",
      "signup.taken": "That username is already taken. Please choose another.",
      "signup.confirm": "Almost done! We have sent a confirmation link to {email}. Click it to activate your account, then log in.",
      "login.title": "Log in", "login.desc": "Log in to your account.", "login.h1": "Welcome back",
      "login.sub": "Log in to manage your account.", "login.submit": "Log in", "login.new": "New here?",
      "login.create": "Create an account", "login.loggingIn": "Logging in...",
      "login.errInvalid": "Incorrect email or password.",
      "login.errConfirm": "Please confirm your email first. Check your inbox for the confirmation link.",
      "account.title": "My account", "account.desc": "Manage your account and newsletter.", "account.h1": "My account",
      "account.username": "Username", "account.email": "Email", "account.newsletter": "Newsletter",
      "account.on": "You are subscribed to the newsletter.", "account.off": "You are not subscribed to the newsletter.",
      "account.subscribe": "Subscribe to the newsletter", "account.unsubscribe": "Unsubscribe",
      "account.okOff": "You have been unsubscribed from the newsletter.",
      "account.okOn": "Thank you! You are now subscribed to the newsletter.",
      "account.errProfile": "Your profile could not be loaded. Please try again later.",
      "err.network": "Cannot reach the server. Please check your internet connection.",
      "err.rate": "Too many attempts. Please wait a little and try again.",
      "err.exists": "An account with this email already exists.",
      "err.weak": "This password is too weak. Please choose a longer one.",
    },

  };

  const lang = "en";
  const locale = "en-GB";
  document.documentElement.lang = lang;

  function t(key, vars) {
    let text = DICT.en[key] || key;
    if (vars) for (const k in vars) text = text.split("{" + k + "}").join(vars[k]);
    return text;
  }

  // Fill every element marked with data-i18n... attributes
  function apply(root) {
    const scope = root || document;
    scope.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    scope.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    scope.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    scope.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
  }

  // The visitor's own first language (any language, e.g. "uz") and their answer to the
  // "translate this page?" question: "no" (remembered) or nothing yet.
  const browserLang = String((navigator.languages && navigator.languages[0]) || navigator.language || "en").toLowerCase().split("-")[0];
  let choice = "";
  try { choice = localStorage.getItem("blog-translate") || ""; } catch (e) {}
  function setChoice(v) { try { localStorage.setItem("blog-translate", v); } catch (e) {} }

  // Texts of the question, in the visitor's language when we have it ({lang} = language name)
  const ASK = {
    en: ["This page is in English. Would you like to read it in {lang}?", "Yes, translate", "No, keep English"],
    fr: ["Cette page est en anglais. Voulez-vous la lire en {lang} ?", "Oui, traduire", "Non, garder l'anglais"],
    it: ["Questa pagina è in inglese. Vuoi leggerla in {lang}?", "Sì, traduci", "No, resta in inglese"],
    es: ["Esta página está en inglés. ¿Quieres leerla en {lang}?", "Sí, traducir", "No, mantener inglés"],
    de: ["Diese Seite ist auf Englisch. Möchten Sie sie auf {lang} lesen?", "Ja, übersetzen", "Nein, Englisch behalten"],
  };
  function ask() {
    const a = ASK[browserLang] || ASK.en;
    let name = browserLang;
    try { name = new Intl.DisplayNames([browserLang], { type: "language" }).of(browserLang) || browserLang; } catch (e) {}
    return { text: a[0].replace("{lang}", name), yes: a[1], no: a[2], lang: ASK[browserLang] ? browserLang : "en" };
  }

  window.I18N = { lang, locale, t, apply, browserLang, choice, setChoice, ask };
})();
