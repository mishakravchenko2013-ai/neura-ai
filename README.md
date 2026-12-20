# NEURA AI

Responsive AI assistant web app with Supabase Auth/DB, Groq chat API, usage limits, and owner-only admin tools.

## What works after setup
- Email/password signup and login via Supabase Auth.
- Chat requests sent server-side to Groq; API key stays on the server.
- Daily request counter and default limit (`DAILY_USER_LIMIT`, default 15).
- Owner bypass via exact `OWNER_EMAIL` match.
- Admin user list, block/unblock, per-user daily limit, and account deletion.
- Mobile-first layout for iPhone Safari.

## Setup
1. Install Node.js 20+ and run `npm install`.
2. Create a Supabase project. In its SQL Editor, run `supabase/schema.sql`.
3. In Supabase Auth settings, configure the site URL and allowed redirect URLs for your deployment. For quick local development, use `http://localhost:3000`.
4. Copy `.env.example` to `.env.local` and fill in Supabase URL, anon key, service role key, Groq API key, and the owner email.
5. Create the owner account at `/signup` using the exact email in `OWNER_EMAIL`.
6. Run `npm run dev`; open `http://localhost:3000`.
7. Deploy to a Node-compatible host. Add the same environment variables to the host dashboard.

## Important security notes
- Never commit `.env.local` or share the Supabase service-role key / Groq API key.
- `OWNER_EMAIL` must be a mailbox controlled by the adult project owner. Do not expose it as a `NEXT_PUBLIC_` variable.
- The admin API uses the Supabase service-role key only on the server and checks the signed-in owner email first.
- Add CAPTCHA / rate limiting at the hosting or edge layer before opening signup publicly. The daily limit in this starter is per account; stronger abuse protection should also include IP throttling and email verification.
- The free Groq allocation and model availability can change. Requests stop with an error when the provider limit is reached; this project does not enable paid billing automatically.
- Free hosting tiers may sleep or throttle. A no-sleep, always-on guarantee generally cannot be promised on a free tier.
- Review the AI provider's data-use terms before sending personal or confidential information.

## Notes
This is a deployable project source, not an already-published live website. You must connect your own Supabase and Groq accounts and deploy it before public users can use it. Payment is not implemented because the requested first version is a free AI utility.
