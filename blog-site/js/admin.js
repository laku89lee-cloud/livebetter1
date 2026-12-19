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
  let editorKind = "post";   // "post" (article) or "guide" while the editor is open
  let quill = null;

  const say = (type, msg) => { App.notice(note, type, msg); if (msg) window.scrollTo({ top: 0, behavior: "smooth" }); };
  const clearSay = () => App.notice(note, "info", "");

  // ---------- tabs ----------
  document.getElementById("admin-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    showTab(b.dataset.tab);
  });
  document.getElementById("new-post-btn").addEventListener("click", () => showEditor(null, currentTab === "guides" ? "guide" : "post"));

  function showTab(tab) {
    currentTab = tab; clearSay();
    document.querySelectorAll("#admin-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    const add = document.getElementById("new-post-btn");
    add.hidden = !(tab === "posts" || tab === "guides");
    add.textContent = tab === "guides" ? "+ New guide" : "+ New article";
    ({ posts: showPosts, guides: showGuides, categories: showCategories, subscribers: showSubscribers, messages: showMessages })[tab]();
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
  //  GUIDES LIST
  // =====================================================================
  async function showGuides() {
    view.innerHTML = '<div class="loading">Loading&hellip;</div>';
    const { data, error } = await db.from("guides")
      .select("id,title,slug,status,price_cents,updated_at").order("updated_at", { ascending: false });
    if (error) { view.innerHTML = ""; return say("error", App.friendlyError(error)); }
    if (!data.length) {
      view.innerHTML = '<div class="empty">You have no guides yet. Click <strong>+ New guide</strong> to write your first one.</div>';
      return;
    }
    view.innerHTML = `<div class="table-wrap"><table class="data">
      <thead><tr><th>Title</th><th>Price</th><th>Status</th><th>Last edited</th><th></th></tr></thead>
      <tbody>${data.map((g) => `
        <tr>
          <td><strong>${esc(g.title)}</strong></td>
          <td>${esc(App.formatPrice(g.price_cents))}</td>
          <td><span class="status status-${g.status}">${g.status === "published" ? "Published" : "Draft"}</span></td>
          <td>${App.formatDate(g.updated_at)}</td>
          <td><div class="row-actions">
            <button class="btn btn-small btn-ghost" data-act="edit" data-id="${g.id}">Edit</button>
            <a class="btn btn-small btn-ghost" href="guide.html?slug=${encodeURIComponent(g.slug)}" target="_blank" rel="noopener">${g.status === "published" ? "View" : "Preview"}</a>
            <button class="btn btn-small btn-danger-ghost" data-act="delete" data-id="${g.id}" data-title="${esc(g.title)}">Delete</button>
          </div></td>
        </tr>`).join("")}</tbody></table></div>`;
    view.querySelectorAll("button[data-act]").forEach((b) => b.addEventListener("click", async () => {
      if (b.dataset.act === "edit") return showEditor(b.dataset.id, "guide");
      if (!confirm(`Delete "${b.dataset.title}" permanently? People who unlocked it lose access. This cannot be undone.`)) return;
      const { error: err } = await db.from("guides").delete().eq("id", b.dataset.id);
      if (err) return say("error", App.friendlyError(err));
      say("success", "Guide deleted.");
      showGuides();
    }));
  }

  // =====================================================================
  //  EDITOR (articles and guides)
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

  function pickFile(accept) {
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file"; input.accept = accept || "image/jpeg,image/png,image/webp,image/gif";
      input.onchange = () => resolve(input.files[0] || null);
      input.click();
    });
  }

  async function uniqueSlug(base, ignoreId, table) {
    let slug = base || "article", n = 1;
    for (;;) {
      let q = db.from(table || "posts").select("id").eq("slug", slug).limit(1);
      if (ignoreId) q = q.neq("id", ignoreId);
      const { data } = await q;
      if (!data || !data.length) return slug;
      n += 1; slug = `${base}-${n}`;
    }
  }

  async function showEditor(id, kind) {
    const isGuide = kind === "guide";
    editorKind = isGuide ? "guide" : "post";
    const noun = isGuide ? "guide" : "article";
    clearSay();
    document.getElementById("admin-tabs").hidden = true;
    document.getElementById("new-post-btn").hidden = true;
    view.innerHTML = '<div class="loading">Loading&hellip;</div>';

    const [{ data: cats }, postRes, contentRes] = await Promise.all([
      isGuide ? Promise.resolve({ data: [] }) : db.from("categories").select("id,name").order("name"),
      id ? db.from(isGuide ? "guides" : "posts").select("*").eq("id", id).maybeSingle() : Promise.resolve({ data: null }),
      id && isGuide ? db.from("guide_content").select("content").eq("guide_id", id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const post = postRes.data || { title: "", excerpt: "", content: "", cover_image_url: "", category_id: null, status: "draft", slug: "", price_cents: 0 };
    if (id && !postRes.data) { leaveEditor(); return say("error", "Not found."); }
    if (isGuide) { post.excerpt = post.summary || ""; post.content = (contentRes.data && contentRes.data.content) || ""; }

    let cover = post.cover_image_url || "";
    let pdfFile = null;                       // a PDF chosen now, uploaded when saving
    let pdfRemoved = false;                   // "Remove PDF" clicked
    const hadPdf = !!post.pdf_path;
    const isPublished = post.status === "published";

    view.innerHTML = `
      <button class="btn btn-small btn-ghost" id="back-btn" type="button">&larr; Back to ${noun}s</button>
      <div class="editor-grid" style="margin-top:1.2rem">
        <div>
          <input class="title-input" id="f-title" type="text" placeholder="${isGuide ? "Guide" : "Article"} title" maxlength="200" value="${esc(post.title)}">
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
          </div>
          ${isGuide ? `
          <div class="panel">
            <h3>Ready-made PDF</h3>
            <p class="hint" id="pdf-status" style="margin-top:0"></p>
            <div class="stack">
              <button class="btn btn-small btn-ghost" id="btn-pdf" type="button">Choose PDF file</button>
              <button class="btn btn-small btn-ghost" id="btn-pdf-text" type="button">Copy its text into the editor</button>
              <button class="btn btn-small btn-danger-ghost" id="btn-pdf-remove" type="button">Remove PDF</button>
            </div>
            <div class="hint">Made with Canva or any other tool (max 50 MB). Visitors can download it exactly as designed, in English. The text in the editor is what they read, translated, and can save as a PDF in their own language.</div>
          </div>
          <div class="panel">
            <h3>Price</h3>
            <div class="field" style="margin:0">
              <input id="f-price" type="number" min="0" step="0.01" value="${((post.price_cents || 0) / 100).toFixed(2)}">
              <div class="hint">Use 0 for a free guide. Visitors can only unlock free guides by themselves. Paid guides stay locked until a payment provider is connected.</div>
            </div>
          </div>` : `
          <div class="panel">
            <h3>Category</h3>
            <div class="field" style="margin:0">
              <select id="f-category">
                <option value="">No category</option>
                ${(cats || []).map((c) => `<option value="${c.id}" ${c.id === post.category_id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
              </select>
              <div class="hint">Add or rename categories in the Categories tab.</div>
            </div>
          </div>`}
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
              <textarea id="f-excerpt" maxlength="300" style="min-height:100px">${esc(post.excerpt || "")}</textarea>
              <div class="hint">A short teaser shown on the blog page (max 300 characters).</div>
            </div>
          </div>
          <div class="panel">
            <h3>Web address</h3>
            <div class="field" style="margin:0">
              <input id="f-slug" type="text" maxlength="80" value="${esc(post.slug || "")}" placeholder="created-from-the-title">
              <div class="hint">Leave empty to create it from the title.</div>
            </div>
          </div>
        </aside>
      </div>`;

    // Rich-text editor
    quill = new Quill("#editor-box", {
      theme: "snow",
      placeholder: isGuide ? "Write your guide here (in English)..." : "Write your article here (in English)...",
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
    quill.clipboard.dangerouslyPasteHTML(post.content || "");

    const $ = (sel) => view.querySelector(sel);
    let currentId = id;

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

    // ----- ready-made PDF (guides only) -----
    function refreshPdf() {
      if (!isGuide) return;
      const has = pdfFile || (hadPdf && !pdfRemoved);
      $("#pdf-status").textContent = pdfFile ? `Chosen: ${pdfFile.name} (saved when you click Save or Publish).`
        : has ? "A PDF is attached." : "No PDF attached.";
      $("#btn-pdf").textContent = has ? "Replace PDF file" : "Choose PDF file";
      $("#btn-pdf-text").hidden = !has;
      $("#btn-pdf-remove").hidden = !has;
    }
    if (isGuide) {
      refreshPdf();
      $("#btn-pdf").addEventListener("click", async () => {
        const f = await pickFile("application/pdf");
        if (!f) return;
        if (f.size > 50 * 1024 * 1024) return say("error", "This PDF is larger than 50 MB.");
        pdfFile = f; pdfRemoved = false; refreshPdf();
      });
      $("#btn-pdf-remove").addEventListener("click", () => {
        if (!confirm("Remove the PDF from this guide? (Applied when you save.)")) return;
        pdfFile = null; pdfRemoved = true; refreshPdf();
      });
      $("#btn-pdf-text").addEventListener("click", async () => {
        const btn = $("#btn-pdf-text");
        const hasText = quill.getText().trim().length > 0;
        if (hasText && !confirm("Replace what is in the editor with the text from the PDF?")) return;
        btn.disabled = true; const label = btn.textContent; btn.textContent = "Reading the PDF…";
        try {
          let buf;
          if (pdfFile) buf = await pdfFile.arrayBuffer();
          else {
            const { data, error } = await db.storage.from("guide-pdfs").download(post.pdf_path);
            if (error) throw error;
            buf = await data.arrayBuffer();
          }
          const html = await PdfText.extract(buf);
          if (!html.trim()) say("error", "No text was found in this PDF (it may be made of images only). Write the text in the editor instead.");
          else { quill.clipboard.dangerouslyPasteHTML(html); say("success", "Text copied. Please read it through and tidy it up before publishing."); }
        } catch (e) { say("error", "The PDF could not be read: " + (e.message || e)); }
        btn.disabled = false; btn.textContent = label;
      });
    }

    async function save(targetStatus) {
      const title = $("#f-title").value.trim();
      if (!title) return say("error", "Please enter a title first.");
      // The editor writes every space as a non-breaking space, which stops lines from
      // wrapping. Turn them back into normal spaces before saving.
      const html = (quill.getSemanticHTML ? quill.getSemanticHTML() : quill.root.innerHTML)
        .replace(/&nbsp;| /g, " ");
      const empty = quill.getText().trim().length === 0 && !html.includes("<img");
      const hasPdf = isGuide && (pdfFile || (hadPdf && !pdfRemoved));
      if (targetStatus === "published" && empty && !hasPdf) return say("error", "Please write some text (or attach a PDF) before publishing.");

      const buttons = view.querySelectorAll("button");
      buttons.forEach((b) => (b.disabled = true));
      const slug = await uniqueSlug(App.slugify($("#f-slug").value.trim() || title), currentId, isGuide ? "guides" : "posts");
      const wasPublished = post.status === "published";

      const record = {
        title, slug,
        cover_image_url: cover || null,
        status: targetStatus,
        published_at: targetStatus === "published" ? (post.published_at || new Date().toISOString()) : post.published_at || null,
      };
      if (isGuide) {
        record.summary = $("#f-excerpt").value.trim() || null;
        record.price_cents = Math.max(0, Math.round((parseFloat($("#f-price").value) || 0) * 100));
      } else {
        record.excerpt = $("#f-excerpt").value.trim() || null;
        record.content = html;
        record.category_id = $("#f-category").value || null;
      }
      if (targetStatus === "draft" && !wasPublished) record.published_at = null;

      const table = isGuide ? "guides" : "posts";
      const res = currentId
        ? await db.from(table).update(record).eq("id", currentId).select().single()
        : await db.from(table).insert(record).select().single();
      if (!res.error && isGuide) {
        // The guide text is stored separately, so only people with access can read it
        const c = await db.from("guide_content").upsert({ guide_id: res.data.id, content: html });
        if (c.error) res.error = c.error;
        // The ready-made PDF goes to a private folder: <guide id>/guide.pdf
        if (!res.error && (pdfFile || pdfRemoved)) {
          const path = `${res.data.id}/guide.pdf`;
          if (pdfFile) {
            const u = await db.storage.from("guide-pdfs").upload(path, pdfFile, { upsert: true, contentType: "application/pdf" });
            if (u.error) res.error = u.error;
          } else {
            await db.storage.from("guide-pdfs").remove([path]);
          }
          if (!res.error) {
            const m = await db.from("guides").update({ pdf_path: pdfFile ? path : null }).eq("id", res.data.id);
            if (m.error) res.error = m.error;
          }
        }
      }
      buttons.forEach((b) => (b.disabled = false));
      if (res.error) return say("error", App.friendlyError(res.error));

      leaveEditor();
      const Noun = isGuide ? "Guide" : "Article";
      say("success", targetStatus === "published"
        ? `${Noun} published. Visitors can see it now.`
        : (wasPublished ? `${Noun} is now unpublished (draft).` : "Draft saved."));
    }

    $("#btn-save-draft").addEventListener("click", () => save(isPublished ? "published" : "draft"));
    const pub = $("#btn-publish"); if (pub) pub.addEventListener("click", () => save("published"));
    const unpub = $("#btn-unpublish"); if (unpub) unpub.addEventListener("click", () => save("draft"));
    window.scrollTo({ top: 0 });
  }

  function leaveEditor() {
    quill = null;
    document.getElementById("admin-tabs").hidden = false;
    document.getElementById("new-post-btn").hidden = false;
    showTab(editorKind === "guide" ? "guides" : "posts");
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
