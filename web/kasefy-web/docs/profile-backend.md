# Profile and listing backend

The web app now reads and writes through Supabase. Browser calls use the publishable key. Postgres functions enforce ownership, matching, and contact visibility.

Local keys live in `.env.development.local`. Do not put the secret key in any `NEXT_PUBLIC_` variable.

## Auth

- Session refresh runs in `proxy.ts`.
- Signup requires email confirmation.
- `return` links are limited to same-site paths.
- Google sign-in stays hidden until `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.

## Profiles

- `get_my_profile` and `update_my_contact` are owner-only.
- Contact details never appear on public listing reads.
- Tutor photos upload to the `avatars` bucket under `{auth_user_id}/`.

## Listings

- Public feeds call `list_open_cases`.
- Public detail calls `get_public_case`. Hidden, matched, closed, and removed listings are not public.
- Owners edit through `get_my_case`, `create_case`, `edit_case`, `hide_case`, `restore_case`, and `close_case`.
- Modes, areas, and languages are Postgres arrays.

## Bookmarks and views

- Bookmarks are private: `save_bookmark`, `remove_bookmark`, `list_my_bookmarks`.
- `POST /api/cases/[number]/views` records one view per listing per browser session.
- Owner visits, feed impressions, and non-open listings do not increment `view_count`.

## Matching

- Apply, accept, decline, and withdraw use the same rules as `core`: 12-hour reply window, re-apply cooldown, and one open tutor listing.
- After a match, `list_my_matches` returns the counterpart contact to the two matched users only.
- A scheduled job marks expired applications as missed.

## Local seed

`supabase/seed.sql` loads sample listings for local development only. Production starts empty until real listings are published.
