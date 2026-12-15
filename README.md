# AcademixShare — GitHub Pages + Supabase

A responsive student resource-sharing website. Students create accounts with an email address and password, browse resources, and upload study materials organised by branch, semester, group, subject and material type.

## Important: GitHub Pages is only the website host

GitHub Pages cannot securely create accounts, send password-reset OTP emails, or store uploaded files by itself. This project uses **Supabase** for authentication, database and private file storage. The browser uses only the Supabase **anon/public key**; never put a Supabase `service_role` key or any private secret in this repository.

## 1. Create the Supabase backend

1. Visit [https://supabase.com](https://supabase.com), create an account and create a new project.
2. Open **Project Settings → API** (or **Data API**) and copy:
   - Project URL
   - `anon` / publishable public key
3. In Supabase, open **SQL Editor → New query**.
4. Open `supabase-schema.sql` from this project, copy all its contents, paste into the SQL Editor and click **Run**.
   - This creates the materials table, row-level security policies and a private `study-materials` file bucket.

## 2. Configure the website

1. Open `app.js`.
2. Replace these two placeholder values at the top:

   ```js
   const SUPABASE_URL = "YOUR_SUPABASE_PROJECT_URL";
   const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";
   ```

   with the Project URL and anon/public key from your Supabase project.

3. Save the file. Do not use the `service_role` key.

## 3. Configure email sign-up and OTP password reset

1. In Supabase, open **Authentication → URL Configuration**.
2. Set **Site URL** to your GitHub Pages URL, for example:
   `https://YOUR-GITHUB-USERNAME.github.io/academixshare/`
3. Add that same URL to **Redirect URLs**. If testing locally, also add:
   `http://localhost:5500/**`
4. Open **Authentication → Email Templates → Reset Password**.
5. For an actual six-digit OTP reset flow, make the reset email template display the token, for example:

   ```html
   <h2>Reset your AcademixShare password</h2>
   <p>Your one-time reset code is:</p>
   <h1>{{ .Token }}</h1>
   <p>This code expires. If you did not request a reset, ignore this email.</p>
   ```

   Keep `{{ .Token }}` exactly as shown. The app verifies this code as a recovery OTP and then updates the password.
6. Ensure email authentication is enabled. Supabase's built-in email service is suitable for initial testing but has sending limits; for a real college-wide rollout, configure a reliable SMTP provider in **Authentication → SMTP Settings** and test delivery, spam-folder placement and rate limits.
7. Test sign-up, email verification, sign-in, forgot password, OTP verification and password update before sharing the site.

## 4. Publish on GitHub Pages

1. Create a GitHub repository named `academixshare` (or another name).
2. Upload these project files to the repository root:
   - `index.html`
   - `styles.css`
   - `app.js`
   - `supabase-schema.sql`
   - `README.md`
3. Open repository **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch `main`, folder `/ (root)`, then click **Save**.
6. Wait for deployment. Your site URL will look like:
   `https://YOUR-GITHUB-USERNAME.github.io/academixshare/`
7. Add that exact URL to Supabase's Site URL and Redirect URLs as described above.

## 5. Run locally (optional)

You can use VS Code with the Live Server extension and open `index.html` using Live Server. Add the local URL (commonly `http://localhost:5500`) to Supabase Redirect URLs. Opening the HTML file directly with `file://` may cause authentication redirect issues.

## Included features

- Email address is the student's login ID; password-based sign-in.
- Account creation with name, email and password.
- Email verification (depending on Supabase confirmation settings).
- Forgot password with six-digit email OTP (requires the reset email template above).
- Responsive, classic navy/blue/gold visual design.
- Upload study resources up to 25 MB.
- Branch / department is free text with suggestions, so new branches can be added without editing code.
- Semester 1–8, group/section, subject, academic year, description and material type.
- Material types: Notes, Record, Assignment, Question Paper, Lab Manual, Presentation, Project and Other.
- Search and filter by keyword, branch, semester and type.
- Private file bucket and short-lived signed download links.
- Row-level security: only signed-in users can browse/download; users can upload into their own storage folder.

## Before using with a whole college

This is a functional starter project, not a fully moderated production platform. Before a large public launch, the college/admin should consider:
- Restricting sign-ups to approved college email domains if required.
- Moderation/reporting and a process for removing copyrighted, harmful or incorrect uploads.
- Storage quotas, backups, abuse prevention and stronger rate limits.
- SMTP setup and testing OTP delivery.
- A privacy notice and acceptable-use policy.
- Admin tools for removing content and managing users.

The current app intentionally lets students enter branch, subject and group names themselves. Students must sign in to view or download shared resources.
