# PAttern PrActice — DAily ChAllenge

by William Lovequist

A small, static web front end with Supabase email/password authentication, an original ten-question daily pattern-recognition challenge, and a shared leaderboard.

The new bank contains 30 original visual and number-pattern items across five categories. It contains no word analogies or verbal-reasoning questions; the server selects two puzzles from each category per UTC day and keeps the answer key private. The previous bank remains active through 2026-12-26 UTC so existing daily attempts are not changed; the harder pattern-only bank begins 2026-12-27 UTC. This is a practice game, not a standardized or clinically validated IQ assessment.

## Live site

The public site is hosted on Netlify: [https://gleeful-quokka-b22ebd.netlify.app/](https://gleeful-quokka-b22ebd.netlify.app/). Netlify hosts only the static front end; Supabase provides authentication, the daily challenge API, and the shared leaderboard. The frontend is published with Netlify Drop; no GitHub repository is required.

The Supabase Edge Function is deployed, its `APP_ORIGIN` is set to the Netlify origin, and Supabase Auth's Site URL and allowed redirect URL include the Netlify origin. `http://localhost:8000` remains an allowed redirect for local development. The public leaderboard has been verified from the deployed site. Authentication is email/password; users sign in separately on the Netlify origin because browser sessions are scoped to each origin.

## Local development

The local preview is available at [http://localhost:8000](http://localhost:8000) while its local server is running. For a separate local preview with Python installed:

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Research notes

- Mensa International describes its online IQ Challenge as entertainment, says it does not qualify someone for Mensa, and recommends a properly administered and supervised test for an IQ result: [Mensa IQ Challenge](https://www.mensa.org/mensa-iq-challenge/).
- The [Standards for Educational and Psychological Testing](https://www.testingstandards.net/open-access-files.html), published jointly by AERA, APA, and NCME, are open access. Meaningful score interpretation requires evidence for the intended use; a short online game without norming and validation should not report an IQ score.
- The item formats here borrow only broad reasoning concepts. Do not copy secure or proprietary test questions. Any future claim of measuring IQ would require qualified psychometric review, appropriate norms, validity and reliability studies, and a properly controlled administration.

## Supabase setup

1. Create a Supabase project.
2. In the Supabase SQL editor, run [`supabase/migrations/20261225130000_daily_challenge.sql`](./supabase/migrations/20261225130000_daily_challenge.sql), or apply it through the Supabase CLI.
3. [`supabase-config.js`](./supabase-config.js) is configured with this project's **Project URL** and **publishable (anon) key**. If switching projects, replace those values. Never place a service-role key in this file.
4. Install the [Supabase CLI](https://supabase.com/docs/guides/cli), log in, link this folder to your project, then deploy the function:

   ```powershell
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push
   supabase functions deploy daily-challenge
   ```

   The CLI reads [`supabase/config.toml`](./supabase/config.toml). The function uses Supabase's server-provided project URL, anon key, and service-role key. The service-role key is server-only and must never be exposed to the browser.
5. Supabase Auth's Site URL and allowed redirect URL must match the deployed site's HTTPS origin. For this deployment, the Site URL and an allowed redirect URL are `https://gleeful-quokka-b22ebd.netlify.app`; `http://localhost:8000` is also allowed for development. The Edge Function's `APP_ORIGIN` secret is set to the Netlify origin. For a different deployment, update `APP_ORIGIN`:

   ```powershell
   supabase secrets set APP_ORIGIN=https://your-domain.example
   ```

   Configure email confirmation and an appropriate production email provider in Supabase Auth before inviting real users. A global leaderboard is shared only among users of the same deployed Supabase project.

## Daily rules

- The challenge date changes at 00:00 UTC.
- Each account gets one started attempt per UTC day. Questions and scoring are determined by the Edge Function, not the browser.
- The leaderboard ranks by score, then completion duration, then submission time. Completing without an account is not supported because scores are account-based.
- In-progress selections are saved in the current browser for convenience. The authoritative attempt and final score are stored in Supabase.

## Production considerations

This starter includes email/password auth and an all-time-per-day leaderboard, but is not a launch-ready assessment product. Add abuse monitoring, privacy and account-deletion flows, moderation for display names, a production email provider, accessibility/usability testing, and qualified review of puzzle quality before inviting a broad audience. Establish a consent/privacy policy appropriate to the places where the site is offered.
