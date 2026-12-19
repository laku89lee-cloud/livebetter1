# Your blog: setup and deployment guide

No programming needed. Follow the parts in order. Total time: about 30 minutes.

**What you have:** a folder of website files. Supabase (free) stores your users, articles and images. Netlify (free) puts the folder on the internet.

---

## Part 0 · Add your logo

1. Rename your logo file to exactly `logo.png`.
2. Put it in the `images` folder of this project (replace any file with the same name).

The logo then appears automatically in the header and footer of every page, and as the browser-tab icon.

> **Dark mode.** The site switches to a dark design automatically when the visitor's device or browser is set to dark. Your logo is placed on a small white rounded box in dark mode and in the (always dark) footer, so it stays readable whatever its colours. If you have a second, light-coloured version of your logo, save it as `images/logo-dark.png` and set `LOGO_DARK: "images/logo-dark.png"` in `js/config.js`. It is then used on dark backgrounds, without the white box.

---

## Part 1 · Create the database in Supabase

1. Go to **supabase.com** and log in. Open your project (or click **New project**, give it a name, choose a database password and save it somewhere safe, pick the region closest to your readers).
2. Wait until the project finishes setting up.
3. In the left menu click **SQL Editor**, then **New query**.
4. Open the file `supabase/schema.sql` from this folder in Notepad (Windows) or TextEdit (Mac). Select everything, copy it.
5. Paste it into the Supabase editor and click **Run**.
6. You should see **Success. No rows returned.** That created your tables, security rules, the image storage and two starter categories.

If you see a red error, copy the message and send it to me.

## Part 2 · Connect the website to Supabase

1. In Supabase click the **gear icon (Project Settings)**, then **API** (it may be called **API Keys**).
2. Copy the **Project URL** (looks like `https://abcdxyz.supabase.co`).
3. Copy the **anon / public** key (a long text starting with `eyJ`; in newer projects it may be called the **publishable** key).
4. Open `js/config.js` in Notepad/TextEdit and replace the two placeholders. Also change `NAME` and `CONTACT_EMAIL` to your own. Save.

**Important:** never paste the **service_role** / **secret** key anywhere in the website. The anon/public key is designed to be public; your data is protected by the security rules from Part 1.

## Part 3 · Deploy the website (free)

1. Go to **app.netlify.com** and create a free account.
2. Find **Add new site → Deploy manually** (drag and drop).
3. Drag the whole `blog-site` folder into the box.
4. After a few seconds you get an address like `https://something.netlify.app`. Open it. Your site is live.
5. (Optional) In **Site configuration → Change site name** you can pick a nicer address. A custom domain such as `yourbrand.com` can be added under **Domain management**.

Alternative: **Cloudflare Pages** (pages.cloudflare.com → Create → Upload assets) works the same way and is also free.

**Whenever you change a file** (for example `js/i18n.js`), go to your Netlify site's **Deploys** tab and drag the folder in again. Writing articles never needs this. You do that in the admin area.

## Part 4 · Tell Supabase your website address

1. In Supabase open **Authentication → URL Configuration**.
2. Set **Site URL** to your website address (for example `https://something.netlify.app`).
3. Under **Redirect URLs** add the same address followed by `/**`, e.g. `https://something.netlify.app/**`. Save.

This makes the links in confirmation emails open your real site.

## Part 5 · Make yourself the administrator

1. Open your live website and click **Sign up**. Create your own account with your own email and a strong password.
2. Open the confirmation email and click the link (check spam). Then log in on the website.
3. Back in Supabase open **SQL Editor → New query**, paste this (replace the email with yours), and click **Run**:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'YOUR-EMAIL@example.com';
```

4. It should say **Success. 1 row affected**.
5. Refresh your website. An **Admin** button now appears in the top menu, visible only to you. Nobody else can use the admin area, even if they type its address, because the database itself refuses them.

## Part 6 · Write your first article

1. Click **Admin → + New article**.
2. Type the title, write the text in the editor. Use the toolbar for headings, bold, lists, quotes, links and the **image** button to add pictures inside the text.
3. On the right: choose a **category**, upload a **cover image**, write a short **summary** (shown on cards).
4. Click **Save draft** to keep working later, or **Publish now** to make it public. Use **Preview** in the articles list to see a draft exactly as readers will.
5. Any article can be unpublished, edited or deleted from the same list.

Other admin tabs: **Categories** (add, rename, delete), **Newsletter subscribers** (list, copy, download CSV) and **Messages** (from your Contact page).

---

## Part 7 · How translation works (nothing to set up)

The whole site is written in English. When a visitor whose browser is in another language opens any page, the site automatically sends them to a translated copy made by Google's free page translator. Every word (menus, buttons, articles) appears in their language, including languages like Uzbek. There is no question to answer.

Good to know:
- Google normally adds a small translation toolbar at the top of translated pages. The site tries to hide it. Google can change how its toolbar works, so if it ever shows up, that is why.
- It only works on your real website address (https), not when you open the files on your own computer, and never in the admin area.
- To see the original English page, add `?notranslate=1` at the end of the address, for example `https://my-blog.vercel.app/blog.html?notranslate=1`.
- The translated page is prepared by Google when it is opened, so it can take a moment. The site sends visitors there before anything else loads, which is the fastest it can be done without writing each text in every language.
- The translation is automatic, so it can contain small mistakes. Logging in or signing up from a translated page may not work; the original English page always does.
- You only write your articles once, in English.

---

---

## Part 8 · Guides (downloadable guides)

**One-time step (existing project).** In Supabase open **SQL Editor → New query**, paste the whole content of `supabase/add-guides.sql` and click **Run**. It should say **Success**. (A new project created from `schema.sql` already has it.)

**One more one-time step, for ready-made PDFs.** Do the same with `supabase/add-guide-pdf.sql` (SQL Editor → New query → paste → Run). Do it after the step above.

**Write a guide.** In **Admin → Guides → + New guide**:
1. Give it a title, a short summary and (optionally) a cover image. Without a cover image the site makes a book-style cover from the title.
2. Write or paste the guide in the editor, exactly like an article (headings, lists, images).
3. Set the **Price**: `0` for a free guide.
4. Click **Publish now**.

**Use a ready-made PDF (Canva or any other tool).** In the guide editor, use the **Ready-made PDF** box on the right: **Choose PDF file** (up to 50 MB), then Save or Publish. Visitors who unlocked the guide get two extra buttons: **Read the original PDF** and **Download the original PDF**. That file keeps your exact design, in English.

**Make it readable in other languages too.** A PDF file cannot be translated by the browser, so the translated version comes from the text in the editor:
1. After choosing the PDF, click **Copy its text into the editor**. The site reads the text of the PDF and puts it in the editor as headings, paragraphs and lists.
2. Read it through and tidy it up. Pictures, colours and layout are not copied; you can add images in the editor.
3. Publish. Visitors read this text version translated into their browser language, and can click **Save as PDF** to get it as a PDF in their language. The original designed PDF stays available in English.

If the PDF is made only of pictures (for example a scanned page) no text can be copied; write the text in the editor instead. A guide can also be only a PDF, with nothing written in the editor, but then it is not translated.

**What visitors do.** They open the guide, create a free account (or log in) and click **Get this free guide**. It then appears under **My account → My guides**. They can read it online, or click **Save as PDF**, which opens the browser's print window: choose "Save as PDF". Because the page is translated into their browser language (Part 7), the PDF they save is in that language too.

**Protection.** The text of a guide is only readable by people who unlocked it (and by you). Visitors can unlock only free guides by themselves. A guide with a price stays locked and shows "Payments are not open yet" until you connect a payment provider.

**When you choose a payment provider.** The only thing it needs to do after a successful payment is add a row to the `guide_access` table (the buyer's user id and the guide id). Come back to Claude with the provider's name and this can be built.

**Affiliate links.** Add them in your articles with the normal link button. The site automatically marks external links in articles as sponsored for search engines, and shows a short affiliate notice under every article and in the footer (this is required in many countries, so please keep it).

**Notes.**
- On phones, "Save as PDF" is in the browser's share or print menu, which looks different on each phone.

---

## Good to know

**Confirmation emails.** Supabase's built-in email sender is for testing and allows only a few emails per hour. While you launch, that is fine. Before promoting the site widely, add your own email sender under **Authentication → SMTP Settings**. Free options include Brevo and Resend. If you want to test quickly without emails, you can switch off **Confirm email** under **Authentication → Sign In / Providers → Email**, but switch it back on later.

**Newsletter.** The site records who agreed to the newsletter (tick box starts unticked) and lets users unsubscribe on their **My account** page. It does not send emails yet. When you are ready, download the subscriber list from the admin area and use a free newsletter tool, only for people who are listed there.

**Privacy and legal pages.** You will collect email addresses, so most countries (including the EU) expect a privacy policy page and a way to contact you. Add one before launch; I can create it with you.

**Free limits.** Supabase free projects pause after a week without activity; opening the dashboard and clicking restore brings them back. A site with regular visitors is not affected.

**Back up.** Supabase → Database → Backups, or simply keep the downloaded CSVs and your original images.

## How the project is organised (for the future)

| Path | What it is |
|---|---|
| `index.html`, `blog.html`, `article.html`, `guides.html`, `guide.html`, `about.html`, `contact.html` | Public pages |
| `signup.html`, `login.html`, `account.html` | Accounts and newsletter choice |
| `admin.html` + `js/admin.js` | Private admin area |
| `js/config.js` | Your settings (URL, keys, name, logo) |
| `js/i18n.js` | All visible texts in every language |
| `js/app.js` | Shared code: header, footer, Supabase connection |
| `css/style.css` | All design; light colours at the top, dark colours just below |
| `supabase/schema.sql` | The complete database definition |
| `supabase/add-guides.sql`, `supabase/add-guide-pdf.sql` | One-time scripts that add guides, and ready-made PDFs for guides, to an existing database |
| `js/pdf-text.js` | Reads the text of a PDF for the guide editor (admin only) |
| `vercel.json`, `robots.txt` | Hosting and search-engine settings (no need to edit) |

To expand later (comments, payments), add new tables in Supabase and new pages that follow the same pattern. Nothing needs to be rebuilt.

**Language.** The site is in English; visitors can translate any page automatically (see Part 7). All texts live in `js/i18n.js`, so you can correct any wording there. The admin area stays in English.

**Width of the article page.** Title, summary, image and text share one column: 80% of the page on computers (never wider than 1200px, so lines stay comfortable to read) and the full width on phones. To change it, edit the line starting `:root { --article-width:` in `css/style.css`.

**The About page text** is also in `js/i18n.js` (the lines starting with `about.`). Replace the sample sentences in each language you keep.

**Dark and light design** follows the visitor's device automatically. There is no switch to maintain.

**Change the colours:** open `css/style.css`; the first block defines `--accent` (the main colour) for light mode, and the block right below it (`prefers-color-scheme: dark`) does the same for dark mode. Change both and redeploy.

## Troubleshooting

| Problem | Fix |
|---|---|
| Yellow "not connected to Supabase" bar | Part 2 not done, or the file was not saved and redeployed. |
| Logo shows a broken icon | The file is not named exactly `images/logo.png`. |
| Signup says "email rate limit exceeded" | Too many test signups. Wait an hour, or set up SMTP (see above). |
| Confirmation link opens a wrong page | Fix **Site URL** in Part 4. |
| No **Admin** button after Part 5 | Log out and in again; check the email in the SQL matches your account exactly. |
| Guides: "Sorry, we could not unlock this guide" | Part 8 one-time step not run, or you are not logged in. |
| Image upload fails | Use JPG, PNG, WebP or GIF under 5 MB; make sure Part 1 ran without errors. |
