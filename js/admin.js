// =====================================================================
//  Private admin area: articles, categories, subscribers, messages.
//  Access is enforced by the database (see supabase/schema.sql);
//  this file only builds the screens.
// =====================================================================
(async function () {
  const { db, session, admin, configured } = await App.init();
  const gate = document.getElementById("admin-gate");
  const appEl = document.getElementById("admin-app");
  const view = document.getElementById("admin-view");
  const note = document.getElementById("admin-notice");
  const esc = App.esc;

  if (!configured) { gate.innerHTML = '<div class="empty">The site is not connected to Supabase yet.</div>'; return; }
  if (!session) { location.replace("login.html"); return; }
  if (!admin) {
    gate.innerHTML = '<div class="empty"><h2>Access denied</h2><p>This area is private.</p><a class="btn" href="index.html">Back to the website</a></div>';
    return;
  }
  gate.hidden = true;
  appEl.hidden = false;

  let currentTab = "posts";
  let quill = null;

  const say = (type, msg) => { App.notice(note, type, msg); if (msg) window.scrollTo({ top: 0, behavior: "smooth" }); };
  const clearSay = () => App.notice(note, "info", "");

  // ---------- tabs ----------
  document.getElementById("admin-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    showTab(b.dataset.tab);
  });
  document.getElementById("new-post-btn").addEventListener("click", () => showEditor(null));

  function showTab(tab) {
    currentTab = tab; clearSay();
    document.querySelectorAll("#admin-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    ({ posts: showPosts, categories: showCategories, subscribers: showSubscribers, messages: showMessages })[tab]();
  }

  // =====================================================================
  //  ARTICLES LIST
  // =====================================================================
  async function showPosts() {
    view.innerHTML = '<div class="loading">Loading&hellip;</div>';
    const { data, error } = await db.from("posts")
      .select("id,title,slug,status,published_at,updated_at,categories(name)")
      .order("updated_at", { ascending: false });
    if (error) { view.innerHTML = ""; return say("error", App.friendlyError(error)); }
    if (!data.length) {
      view.innerHTML = '<div class="empty">You have no articles yet. Click <strong>+ New article</strong> to write your first one.</div>';
      return;
    }
    view.innerHTML = `<div class="table-wrap"><table class="data">
      <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Last edited</th><th></th></tr></thead>
      <tbody>${data.map((p) => `
        <tr>
          <td><strong>${esc(p.title)}</strong></td>
          <td>${p.categories ? esc(p.categories.name) : '<span class="muted">&mdash;</span>'}</td>
          <td><span class="status status-${p.status}">${p.status === "published" ? "Published" : "Draft"}</span></td>
          <td>${App.formatDate(p.updated_at)}</td>
          <td><div class="row-actions">
            <button class="btn btn-small btn-ghost" data-act="edit" data-id="${p.id}">Edit</button>
            <a class="btn btn-small btn-ghost" href="article.html?slug=${encodeURIComponent(p.slug)}" target="_blank" rel="noopener">${p.status === "published" ? "View" : "Preview"}</a>
            <button class="btn btn-small btn-danger-ghost" data-act="delete" data-id="${p.id}" data-title="${esc(p.title)}">Delete</button>
          </div></td>
        </tr>`).join("")}</tbody></table></div>`;
    view.querySelectorAll("button[data-act]").forEach((b) => b.addEventListener("click", async () => {
      if (b.dataset.act === "edit") return showEditor(b.dataset.id);
      if (!confirm(`Delete "${b.dataset.title}" permanently? This cannot be undone.`)) return;
      const { error: err } = await db.from("posts").delete().eq("id", b.dataset.id);
      if (err) return say("error", App.friendlyError(err));
      say("success", "Article deleted.");
      showPosts();
    }));
  }

  // =====================================================================
  //  EDITOR
  // =====================================================================
  async function uploadImage(file) {
    if (!file) return null;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) { say("error", "Please choose a JPG, PNG, WebP or GIF image."); return null; }
    if (file.size > 5 * 1024 * 1024) { say("error", "This image is larger than 5 MB. Please choose a smaller one."); return null; }
    const ext = file.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${new Date().getFullYear()}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await db.storage.from("blog-images").upload(path, file, { cacheControl: "31536000", contentType: file.type });
    if (error) { say("error", "Image upload failed: " + App.friendlyError(error)); return null; }
    return db.storage.from("blog-images").getPublicUrl(path).data.publicUrl;
  }

  function pickFile() {
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file"; input.accept = "image/jpeg,image/png,image/webp,image/gif";
      input.onchange = () => resolve(input.files[0] || null);
      input.click();
    });
  }

  async function uniqueSlug(base, ignoreId) {
    let slug = base || "article", n = 1;
    for (;;) {
      let q = db.from("posts").select("id").eq("slug", slug).limit(1);
      if (ignoreId) q = q.neq("id", ignoreId);
      const { data } = await q;
      if (!data || !data.length) return slug;
      n += 1; slug = `${base}-${n}`;
    }
  }

  // Names shown on the language tabs of the editor
  const LANG_NAMES = { en: "English", it: "Italiano", fr: "Français", es: "Español", de: "Deutsch" };
  const ORIG = App.ORIGINAL_LANG;                       // the language you write in (English)
  const LANGS = [ORIG, ...I18N.supported.filter((l) => l !== ORIG)];

  // Normal spaces instead of the editor's non-breaking ones (see note in save)
  const plain = (html) => (html || "").replace(/&nbsp;| /g, " ");
  const hasText = (html) => /<img/i.test(html || "") || (html || "").replace(/<[^>]*>/g, "").replace(/&nbsp;|\s/g, "").length > 0;

  async function showEditor(id) {
    clearSay();
    document.getElementById("admin-tabs").hidden = true;
    document.getElementById("new-post-btn").hidden = true;
    view.innerHTML = '<div class="loading">Loading&hellip;</div>';

    const [{ data: cats }, postRes, trRes] = await Promise.all([
      db.from("categories").select("id,name").order("name"),
      id ? db.from("posts").select("*").eq("id", id).maybeSingle() : Promise.resolve({ data: null }),
      id ? db.from("post_translations").select("lang,title,excerpt,content").eq("post_id", id) : Promise.resolve({ data: [] }),
    ]);
    const post = postRes.data || { title: "", excerpt: "", content: "", cover_image_url: "", category_id: null, status: "draft", slug: "" };
    if (id && !postRes.data) { leaveEditor(); return say("error", "Article not found."); }
    const translationsError = trRes.error ? App.friendlyError(trRes.error) : "";

    // The text of every language: { en: {title, excerpt, content}, it: {...}, ... }
    const texts = {};
    LANGS.forEach((l) => (texts[l] = { title: "", excerpt: "", content: "" }));
    texts[ORIG] = { title: post.title || "", excerpt: post.excerpt || "", content: post.content || "" };
    const savedLangs = [];
    (trRes.data || []).forEach((t) => {
      texts[t.lang] = { title: t.title || "", excerpt: t.excerpt || "", content: t.content || "" };
      savedLangs.push(t.lang);
    });
    let curLang = ORIG;

    let cover = post.cover_image_url || "";
    const isPublished = post.status === "published";

    view.innerHTML = `
      <button class="btn btn-small btn-ghost" id="back-btn" type="button">&larr; Back to articles</button>
      <div class="editor-grid" style="margin-top:1.2rem">
        <div>
          <div class="tabs" id="lang-tabs" style="margin-bottom:1rem"></div>
          <div id="lang-note" class="muted" style="font-size:.9rem;margin-bottom:1rem" hidden></div>
          <input class="title-input" id="f-title" type="text" placeholder="Article title" maxlength="200">
          <div id="editor-box"></div>
        </div>
        <aside>
          <div class="panel">
            <h3>Publish</h3>
            <p class="muted" style="font-size:.9rem">Status: <span class="status status-${post.status}">${isPublished ? "Published" : "Draft"}</span></p>
            <div class="stack">
              <button class="btn" id="btn-save-draft" type="button">${isPublished ? "Save changes" : "Save draft"}</button>
              ${isPublished
                ? '<button class="btn btn-ghost" id="btn-unpublish" type="button">Unpublish (back to draft)</button>'
                : '<button class="btn btn-ghost" id="btn-publish" type="button">Publish now</button>'}
            </div>
            <div class="hint" style="margin-top:.7rem">Saves the text in every language tab.</div>
          </div>
          <div class="panel">
            <h3>Category</h3>
            <div class="field" style="margin:0">
              <select id="f-category">
                <option value="">No category</option>
                ${(cats || []).map((c) => `<option value="${c.id}" ${c.id === post.category_id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
              </select>
              <div class="hint">Add or rename categories in the Categories tab.</div>
            </div>
          </div>
          <div class="panel">
            <h3>Cover image</h3>
            <div class="cover-preview" id="cover-preview" ${cover ? "" : "hidden"}><img id="cover-img" src="${esc(cover)}" alt=""></div>
            <div class="stack">
              <button class="btn btn-small btn-ghost" id="btn-cover" type="button">${cover ? "Change image" : "Upload image"}</button>
              <button class="btn btn-small btn-danger-ghost" id="btn-cover-remove" type="button" ${cover ? "" : "hidden"}>Remove image</button>
            </div>
          </div>
          <div class="panel">
            <h3>Summary</h3>
            <div class="field" style="margin:0">
              <textarea id="f-excerpt" maxlength="300" style="min-height:100px"></textarea>
              <div class="hint">A short teaser shown on the blog page (max 300 characters). Follows the language tab.</div>
            </div>
          </div>
          <div class="panel">
            <h3>Web address</h3>
            <div class="field" style="margin:0">
              <input id="f-slug" type="text" maxlength="80" value="${esc(post.slug || "")}" placeholder="created-from-the-title">
              <div class="hint">Leave empty to create it from the English title.</div>
            </div>
          </div>
        </aside>
      </div>`;

    // Rich-text editor
    quill = new Quill("#editor-box", {
      theme: "snow",
      placeholder: "Write your article here...",
      modules: {
        toolbar: {
          container: [
            [{ header: [2, 3, false] }],
            ["bold", "italic", "underline"],
            [{ list: "ordered" }, { list: "bullet" }],
            ["blockquote", "link", "image"],
            ["clean"],
          ],
          handlers: {
            image: async function () {
              const file = await pickFile();
              const url = await uploadImage(file);
              if (!url) return;
              const range = quill.getSelection(true);
              quill.insertEmbed(range.index, "image", url, "user");
              quill.setSelection(range.index + 1);
            },
          },
        },
      },
    });

    const $ = (sel) => view.querySelector(sel);
    let currentId = id;

    // ---------- language tabs ----------
    const currentContent = () => plain(quill.getSemanticHTML ? quill.getSemanticHTML() : quill.root.innerHTML);

    function stash() {                       // remember what is on screen for the current language
      texts[curLang] = { title: $("#f-title").value.trim(), excerpt: $("#f-excerpt").value.trim(), content: currentContent() };
      if (!hasText(texts[curLang].content)) texts[curLang].content = "";
    }

    function drawTabs() {
      $("#lang-tabs").innerHTML = LANGS.map((l) => {
        const done = l === ORIG || texts[l].title || hasText(texts[l].content);
        const label = (LANG_NAMES[l] || l.toUpperCase()) + (l === ORIG ? " (original)" : "") + (l !== ORIG && done ? " ✓" : "");
        return `<button type="button" data-lang="${l}" class="${l === curLang ? "active" : ""}">${esc(label)}</button>`;
      }).join("");
    }

    function showLang(lang) {
      curLang = lang;
      const t = texts[lang], original = lang === ORIG;
      $("#f-title").value = t.title;
      $("#f-title").placeholder = original ? "Article title" : `Title in ${LANG_NAMES[lang] || lang} (English: ${texts[ORIG].title || "…"})`;
      $("#f-excerpt").value = t.excerpt;
      quill.clipboard.dangerouslyPasteHTML(t.content || "");
      const note = $("#lang-note");
      if (original) { note.hidden = true; note.innerHTML = ""; }
      else {
        const can = typeof Translator !== "undefined";
        note.hidden = false;
        note.innerHTML = `Visitors whose browser is set to <strong>${esc(LANG_NAMES[lang] || lang)}</strong> will read this version. If you leave it empty, they see the English article.
          <div class="stack" style="grid-auto-flow:column;justify-content:start;margin-top:.6rem">
            <button class="btn btn-small btn-ghost" type="button" id="btn-autotranslate">Translate automatically</button>
            <button class="btn btn-small btn-ghost" type="button" id="btn-copy-en">Copy the English text here</button>
          </div>
          <div class="hint" id="auto-hint">${can ? "Uses your browser's free built-in translator. Always read the result before publishing." : "Automatic translation needs a recent desktop version of Google Chrome. Otherwise paste a translation here."}</div>`;
        $("#btn-autotranslate").addEventListener("click", autoTranslate);
        $("#btn-copy-en").addEventListener("click", () => {
          if (hasText(currentContent()) && !confirm("Replace the text on this tab with the English text?")) return;
          const en = texts[ORIG];
          $("#f-title").value = en.title; $("#f-excerpt").value = en.excerpt; quill.clipboard.dangerouslyPasteHTML(en.content || "");
        });
      }
      drawTabs();
    }

    $("#lang-tabs").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b || b.dataset.lang === curLang) return;
      stash(); showLang(b.dataset.lang);
    });

    // ---------- optional automatic translation (Chrome's built-in translator) ----------
    async function translateHtml(translator, html) {
      const doc = new DOMParser().parseFromString("<body>" + html + "</body>", "text/html");
      const walker = document.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
      const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
      for (const n of nodes) {
        const raw = n.nodeValue, core = raw.trim();
        if (!core) continue;
        const lead = raw.slice(0, raw.indexOf(core)), trail = raw.slice(raw.indexOf(core) + core.length);
        n.nodeValue = lead + (await translator.translate(core)) + trail;
      }
      return doc.body.innerHTML;
    }

    async function autoTranslate() {
      if (typeof Translator === "undefined") return say("error", "Automatic translation needs a recent desktop version of Google Chrome. You can also paste a translation here.");
      stash();
      const src = texts[ORIG];
      if (!src.title && !hasText(src.content)) return say("error", "Write the English article first.");
      if ((texts[curLang].title || hasText(texts[curLang].content)) && !confirm("Replace the text on this tab with a new automatic translation?")) return;
      const btn = $("#btn-autotranslate"); btn.disabled = true;
      try {
        const opts = { sourceLanguage: ORIG, targetLanguage: curLang };
        if ((await Translator.availability(opts)) === "unavailable") throw new Error("Your browser cannot translate from English to " + (LANG_NAMES[curLang] || curLang) + ".");
        say("info", "Translating… The first time, the browser downloads the language pack, which can take a minute.");
        const translator = await Translator.create({ ...opts, monitor(m) {
          m.addEventListener("downloadprogress", (e) => say("info", "Downloading the language pack: " + Math.round(e.loaded * 100) + "%"));
        } });
        const title = src.title ? await translator.translate(src.title) : "";
        const excerpt = src.excerpt ? await translator.translate(src.excerpt) : "";
        const content = hasText(src.content) ? await translateHtml(translator, src.content) : "";
        texts[curLang] = { title, excerpt, content: plain(content) };
        showLang(curLang);
        say("success", "Translated. Please read it through before publishing: automatic translations can contain mistakes.");
      } catch (err) {
        say("error", "Automatic translation did not work: " + (err && err.message ? err.message : err));
      }
      const again = $("#btn-autotranslate"); if (again) again.disabled = false;
    }

    // ---------- cover image ----------
    $("#back-btn").addEventListener("click", () => { if (confirm("Leave without saving the latest changes?")) leaveEditor(); });
    $("#btn-cover").addEventListener("click", async () => {
      const url = await uploadImage(await pickFile());
      if (!url) return;
      cover = url; $("#cover-img").src = url; $("#cover-preview").hidden = false;
      $("#btn-cover").textContent = "Change image"; $("#btn-cover-remove").hidden = false;
    });
    $("#btn-cover-remove").addEventListener("click", () => {
      cover = ""; $("#cover-preview").hidden = true; $("#btn-cover").textContent = "Upload image"; $("#btn-cover-remove").hidden = true;
    });

    // ---------- saving ----------
    async function save(targetStatus) {
      stash();
      const en = texts[ORIG];
      if (!en.title) { if (curLang !== ORIG) { showLang(ORIG); } return say("error", "Please enter the English title first."); }
      if (targetStatus === "published" && !hasText(en.content)) return say("error", "Please write the English text before publishing.");

      // Each translation needs a title and a text (or both left empty)
      const filled = LANGS.filter((l) => l !== ORIG && (texts[l].title || hasText(texts[l].content)));
      for (const l of filled) {
        if (!texts[l].title || !hasText(texts[l].content)) {
          showLang(l);
          return say("error", `The ${LANG_NAMES[l] || l} version needs both a title and a text. Fill in both, or clear it to skip this language.`);
        }
      }
      if (translationsError && (filled.length || savedLangs.length)) {
        return say("error", "Translations are not set up in your database yet. Run the script supabase/add-translations.sql once (see the setup guide). Error: " + translationsError);
      }

      const buttons = view.querySelectorAll("button");
      buttons.forEach((b) => (b.disabled = true));
      const slug = await uniqueSlug(App.slugify($("#f-slug").value.trim() || en.title), currentId);
      const wasPublished = post.status === "published";

      const record = {
        title: en.title, slug,
        excerpt: en.excerpt || null,
        content: en.content,
        cover_image_url: cover || null,
        category_id: $("#f-category").value || null,
        status: targetStatus,
        published_at: targetStatus === "published" ? (post.published_at || new Date().toISOString()) : post.published_at || null,
      };
      if (targetStatus === "draft" && !wasPublished) record.published_at = null;

      const res = currentId
        ? await db.from("posts").update(record).eq("id", currentId).select().single()
        : await db.from("posts").insert(record).select().single();
      if (res.error) { buttons.forEach((b) => (b.disabled = false)); return say("error", App.friendlyError(res.error)); }
      currentId = res.data.id;

      // Translations: add or update the filled ones, remove the ones that were cleared
      if (!translationsError) {
        const rows = filled.map((l) => ({ post_id: currentId, lang: l, title: texts[l].title, excerpt: texts[l].excerpt || null, content: texts[l].content, updated_at: new Date().toISOString() }));
        const removed = savedLangs.filter((l) => !filled.includes(l));
        let trErr = null;
        if (rows.length) trErr = (await db.from("post_translations").upsert(rows, { onConflict: "post_id,lang" })).error;
        if (!trErr && removed.length) trErr = (await db.from("post_translations").delete().eq("post_id", currentId).in("lang", removed)).error;
        if (trErr) {
          buttons.forEach((b) => (b.disabled = false));
          return say("error", "The English article was saved, but the translations were not: " + App.friendlyError(trErr));
        }
      }

      leaveEditor();
      say("success", targetStatus === "published"
        ? "Article published. Visitors can read it now."
        : (wasPublished ? "Article is now unpublished (draft)." : "Draft saved."));
    }

    $("#btn-save-draft").addEventListener("click", () => save(isPublished ? "published" : "draft"));
    const pub = $("#btn-publish"); if (pub) pub.addEventListener("click", () => save("published"));
    const unpub = $("#btn-unpublish"); if (unpub) unpub.addEventListener("click", () => save("draft"));

    showLang(ORIG);
    if (translationsError) say("error", "Translations are not set up in your database yet. Run the script supabase/add-translations.sql once (see the setup guide). You can still write and publish the English article.");
    window.scrollTo({ top: 0 });
  }

  function leaveEditor() {
    quill = null;
    document.getElementById("admin-tabs").hidden = false;
    document.getElementById("new-post-btn").hidden = false;
    showTab("posts");
  }

  // =====================================================================
  //  CATEGORIES
  // =====================================================================
  async function showCategories() {
    view.innerHTML = '<div class="loading">Loading&hellip;</div>';
    const { data, error } = await db.from("categories").select("id,name,slug").order("name");
    if (error) { view.innerHTML = ""; return say("error", App.friendlyError(error)); }
    view.innerHTML = `
      <form class="inline-form" id="cat-form">
        <input type="text" id="cat-name" placeholder="New category name" maxlength="50" required>
        <button class="btn" type="submit">Add category</button>
      </form>
      ${data.length ? `<div class="table-wrap"><table class="data">
        <thead><tr><th>Name</th><th>Web address</th><th></th></tr></thead>
        <tbody>${data.map((c) => `<tr>
          <td><strong>${esc(c.name)}</strong></td><td class="muted">${esc(c.slug)}</td>
          <td><div class="row-actions">
            <button class="btn btn-small btn-ghost" data-act="rename" data-id="${c.id}" data-name="${esc(c.name)}">Rename</button>
            <button class="btn btn-small btn-danger-ghost" data-act="delete" data-id="${c.id}" data-name="${esc(c.name)}">Delete</button>
          </div></td></tr>`).join("")}</tbody></table></div>`
        : '<div class="empty">No categories yet.</div>'}`;

    document.getElementById("cat-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("cat-name").value.trim();
      const slug = App.slugify(name);
      if (!name || !slug) return say("error", "Please enter a category name.");
      const { error: err } = await db.from("categories").insert({ name, slug });
      if (err) return say("error", /duplicate/i.test(err.message) ? "A category with this name already exists." : App.friendlyError(err));
      say("success", "Category added."); showCategories();
    });
    view.querySelectorAll("button[data-act]").forEach((b) => b.addEventListener("click", async () => {
      if (b.dataset.act === "rename") {
        const name = (prompt("New name for this category:", b.dataset.name) || "").trim();
        if (!name || name === b.dataset.name) return;
        const { error: err } = await db.from("categories").update({ name, slug: App.slugify(name) }).eq("id", b.dataset.id);
        if (err) return say("error", /duplicate/i.test(err.message) ? "A category with this name already exists." : App.friendlyError(err));
        say("success", "Category renamed."); return showCategories();
      }
      if (!confirm(`Delete the category "${b.dataset.name}"? Articles in it will simply have no category.`)) return;
      const { error: err } = await db.from("categories").delete().eq("id", b.dataset.id);
      if (err) return say("error", App.friendlyError(err));
      say("success", "Category deleted."); showCategories();
    }));
  }

  // =====================================================================
  //  NEWSLETTER SUBSCRIBERS
  // =====================================================================
  async function showSubscribers() {
    view.innerHTML = '<div class="loading">Loading&hellip;</div>';
    const { data, error } = await db.from("profiles")
      .select("username,email,newsletter_consent_at").eq("newsletter_consent", true).order("newsletter_consent_at", { ascending: false });
    if (error) { view.innerHTML = ""; return say("error", App.friendlyError(error)); }
    if (!data.length) { view.innerHTML = '<div class="empty">Nobody has subscribed to the newsletter yet.</div>'; return; }
    const emails = data.map((s) => s.email).join(", ");
    view.innerHTML = `
      <p><strong>${data.length}</strong> subscriber${data.length === 1 ? "" : "s"}. Only people who ticked the consent box (or subscribed later from their account) are listed.</p>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>Username</th><th>Email</th><th>Subscribed on</th></tr></thead>
        <tbody>${data.map((s) => `<tr><td>${esc(s.username)}</td><td>${esc(s.email)}</td><td>${App.formatDate(s.newsletter_consent_at)}</td></tr>`).join("")}</tbody>
      </table></div>
      <div style="margin-top:1.2rem">
        <button class="btn btn-ghost" id="copy-emails" type="button">Copy all email addresses</button>
        <button class="btn btn-ghost" id="download-csv" type="button">Download as CSV</button>
      </div>`;
    document.getElementById("copy-emails").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(emails); say("success", "Email addresses copied."); }
      catch { say("error", "Copying is not allowed by your browser."); }
    });
    document.getElementById("download-csv").addEventListener("click", () => {
      const csv = "username,email,subscribed_on\n" + data.map((s) => [s.username, s.email, s.newsletter_consent_at || ""].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      a.download = "newsletter-subscribers.csv"; a.click();
    });
  }

  // =====================================================================
  //  CONTACT MESSAGES
  // =====================================================================
  async function showMessages() {
    view.innerHTML = '<div class="loading">Loading&hellip;</div>';
    const { data, error } = await db.from("contact_messages").select("*").order("created_at", { ascending: false });
    if (error) { view.innerHTML = ""; return say("error", App.friendlyError(error)); }
    if (!data.length) { view.innerHTML = '<div class="empty">No messages yet.</div>'; return; }
    view.innerHTML = `<div class="table-wrap"><table class="data">
      <thead><tr><th>From</th><th>Message</th><th>Date</th><th></th></tr></thead>
      <tbody>${data.map((m) => `<tr class="${m.is_read ? "" : "msg-unread"}">
        <td>${esc(m.name)}<br><a href="mailto:${esc(m.email)}" style="font-weight:400">${esc(m.email)}</a></td>
        <td class="msg-body">${esc(m.message)}</td>
        <td>${App.formatDate(m.created_at)}</td>
        <td><div class="row-actions">
          <button class="btn btn-small btn-ghost" data-act="read" data-id="${m.id}" data-read="${m.is_read}">${m.is_read ? "Mark unread" : "Mark read"}</button>
          <button class="btn btn-small btn-danger-ghost" data-act="delete" data-id="${m.id}">Delete</button>
        </div></td></tr>`).join("")}</tbody></table></div>`;
    view.querySelectorAll("button[data-act]").forEach((b) => b.addEventListener("click", async () => {
      if (b.dataset.act === "read") {
        const { error: err } = await db.from("contact_messages").update({ is_read: b.dataset.read !== "true" }).eq("id", b.dataset.id);
        if (err) return say("error", App.friendlyError(err));
      } else {
        if (!confirm("Delete this message permanently?")) return;
        const { error: err } = await db.from("contact_messages").delete().eq("id", b.dataset.id);
        if (err) return say("error", App.friendlyError(err));
      }
      showMessages();
    }));
  }

  showTab("posts");
})();
