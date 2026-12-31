# Heartly

Heartly is a new dating-platform project scaffold built with Next.js, TypeScript, and a Supabase-ready foundation.

## Run locally (Windows PowerShell)

1. Install Node.js 22 or newer.
2. Extract this ZIP.
3. Open the extracted `heartly` folder in VS Code.
4. Open the VS Code terminal and run:

```powershell
npm install
npm run dev
```

5. Open http://localhost:3000

## Supabase setup (next integration step)

Copy `.env.example` to `.env.local`, then add your Supabase project URL and public anon key:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
```

Do not put a Supabase service-role key in browser-exposed environment variables.

## Current build contents

- Responsive Heartly landing page
- Login and registration UI
- Discover profile preview
- Matches, messages, profile, settings, and admin screen shells
- Supabase browser/server client helpers
- TypeScript and Next.js configuration

## Important implementation status

The screens currently contain presentation scaffolding and sample preview content. Authentication forms, OTP delivery, profile persistence, matching, real-time chat, audio/video calling, moderation, and admin authorization are **not yet connected**. Those require the next implementation stages, including Supabase schema and policies, a configured email/SMS provider, and a calling provider. Do not deploy this as a production dating service until those features and security controls are implemented and tested.

## Planned implementation sequence

1. Supabase database schema, Row Level Security, auth and OTP
2. Real onboarding, profile/photo storage and preferences
3. Discovery, likes and mutual matches
4. Realtime chat and notifications
5. Audio/video calls using a calling provider with server-issued tokens
6. Admin roles, reports, moderation and safety tooling
