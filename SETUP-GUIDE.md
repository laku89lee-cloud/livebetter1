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

## Part 3 · Deploy the website (free), replacement
Unzip blog-site.zip on your computer. Use the unzipped folder, not the zip itself. If you drop the zip, Vercel will ask which page is the homepage.
1. Go to vercel.com and create a free account (Sign up). You can deploy without an account, but the site is deleted when a countdown ends unless you claim it, so sign up first.
2. Open vercel.com/drop (also reachable from Add New → Project).
3. Drag the unzipped blog-site folder onto the page.
4. Choose your team (on a new account it's your personal one) and type a project name, for example my-blog. The name becomes your address, so pick it with care.
5. Click Deploy. After a few seconds you get an address like https://my-blog.vercel.app. Open it and your site is live.
(Optional) A custom domain such as yourbrand.com can be added in your project under Settings → Domains.

6. Delete the old "Alternative: Cloudflare Pages" line, or keep it as a second option.

7. Whenever you change a file (for example js/i18n.js), open your project in the Vercel dashboard and drag the folder onto it. This creates a new live version. Writing articles never needs this, because you do that in the admin area.

## Part 4 · Tell Supabase your website address, replacement text
1. In Supabase open Authentication → URL Configuration.
2. Set Site URL to your Vercel address, for example https://my-blog.vercel.app.
3. Under Redirect URLs add https://my-blog.vercel.app/**. Save.

4. Use the main project address that Vercel shows in your dashboard, not a long address with random letters. Those longer ones belong to individual deployments and change each time. If you add a custom domain later, add it here too.

## Part 5 · Make yourself the administrator

1. Open your live website and click **Sign up**. Create your own account with your own email and a strong password.
2. Open the confirmation email and click the link (check spam). Then log in on the website.
3. Back in Supabase open **SQL Editor → New query**, paste this (replace the email with yours), and click **Run**:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'livebetter159@gmail.com';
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

## Good to know

**Confirmation emails.** Supabase's built-in email sender is for testing and allows only a few emails per hour. While you launch, that is fine. Before promoting the site widely, add your own email sender under **Authentication → SMTP Settings**. Free options include Brevo and Resend. If you want to test quickly without emails, you can switch off **Confirm email** under **Authentication → Sign In / Providers → Email**, but switch it back on later.

**Newsletter.** The site records who agreed to the newsletter (tick box starts unticked) and lets users unsubscribe on their **My account** page. It does not send emails yet. When you are ready, download the subscriber list from the admin area and use a free newsletter tool, only for people who are listed there.

**Privacy and legal pages.** You will collect email addresses, so most countries (including the EU) expect a privacy policy page and a way to contact you. Add one before launch; I can create it with you.

**Free limits.** Supabase free projects pause after a week without activity; opening the dashboard and clicking restore brings them back. A site with regular visitors is not affected.

**Back up.** Supabase → Database → Backups, or simply keep the downloaded CSVs and your original images.

## How the project is organised (for the future)

| Path | What it is |
|---|---|
| `index.html`, `blog.html`, `article.html`, `about.html`, `contact.html` | Public pages |
| `signup.html`, `login.html`, `account.html` | Accounts and newsletter choice |
| `admin.html` + `js/admin.js` | Private admin area |
| `js/config.js` | Your settings (URL, keys, name, logo) |
| `js/i18n.js` | All visible texts in every language |
| `js/app.js` | Shared code: header, footer, Supabase connection |
| `css/style.css` | All design; light colours at the top, dark colours just below |
| `supabase/schema.sql` | The complete database definition |

To expand later (comments, payments, translations), add new tables in Supabase and new pages that follow the same pattern. Nothing needs to be rebuilt.

**Languages.** The site shows itself in the language of the visitor's browser: English, French, Italian, Spanish or German. Any other language falls back to English. The texts live in `js/i18n.js`, one block per language, so you can correct any wording there. To add a language, copy the whole `en` block, rename it (e.g. `pt`), translate the texts and add it to the `LOCALES` line at the top. Your own articles, categories and image captions are shown exactly as you wrote them, in one language. The admin area stays in English.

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
| Image upload fails | Use JPG, PNG, WebP or GIF under 5 MB; make sure Part 1 ran without errors. |
