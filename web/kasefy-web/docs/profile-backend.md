# Profile and form backend handoff

The web app is still mock-only. These notes map each frontend seam to the reads, writes, validation, and visibility rules a later API must provide. Do not treat mock totals as production analytics.

Mock state lives in `lib/mock-store.tsx`. Refreshing the page resets login, own listings, bookmarks, view increments, and newly accepted matches. Sample listings in `lib/sample-data.ts` remain.

There is currently no HTTP API. Telegram talks to `core/src/kasefy_core` directly.

## Listing lookup

Frontend seam: `lib/resolve-case.ts`, feed overlay in `LandingFeed`, `CaseDetailLoader`, `EditCaseLoader`.

Needed:

- `GET /cases?kind=student|tutor&status=open` for feeds
- `GET /cases/{number}` for public detail
- `GET /me/cases/{number}` for the owner edit form

Rules:

- Overlay owner edits on the public catalog. A listing must appear once.
- Student detail stays `noindex`. Tutor detail may be indexed.
- Unknown numbers return 404. Hidden, matched, closed, or removed listings are not public, except the owner may still open their own edit form.
- Newly published mock listings use `Date.now()` ids. The API should assign stable ids and case numbers.

Example public payload:

```json
{
  "number": "T201",
  "kind": "tutor",
  "status": "open",
  "tutorName": "陳嘉怡",
  "education": "大學畢業生",
  "subjects": [{ "subject": "英文" }, { "subject": "IELTS" }],
  "feeMin": 280,
  "feeMax": 320,
  "modes": ["上門 1 對 1"],
  "areas": ["沙田"],
  "detailLocation": "可上門沙田至大埔",
  "lessonsPerWeek": 2,
  "minutesPerLesson": 90,
  "availability": { "flexible": true, "days": [] },
  "viewCount": 210,
  "lifetimeMatchCount": 12
}
```

Student payloads must omit tutor-only fields and must not include contact details.

## Weekly availability

Frontend seam: `availability` on `CaseRecord`, `AvailabilityPicker`, `formatAvailability`.

Needed on create and update:

```json
{
  "availability": {
    "flexible": false,
    "days": [
      { "day": "星期四", "start": "18:00", "end": "20:00" },
      { "day": "星期五" }
    ]
  }
}
```

Validation:

- `flexible: true` is exclusive with `days`.
- Days are `星期一` through `星期日`, Hong Kong time.
- `start` and `end` are optional together. If one is present, both are required and `start < end`.
- Omit `availability` for unspecified. Do not invent times for legacy rows.
- Keep `lessonsPerWeek` and `minutesPerLesson` separate. Availability is possible times, not a booking calendar.

Suggested storage: JSON on `cases`, or a child table keyed by case id and weekday. Telegram cards can keep showing only weekly volume until the bot form is updated.

## Bookmarks

Frontend seam: account-scoped `savedByAccount`, `BookmarkButton`, `/me` 收藏, login return `?save=1`.

Needed:

- `PUT /me/bookmarks/{number}` idempotent save
- `DELETE /me/bookmarks/{number}` remove
- `GET /me/bookmarks` private list

Rules:

- Sign-in required. Guests are sent to login and returned to the listing.
- After login, apply the requested save once. If it is already saved, leave it saved.
- Bookmarks are private. Do not expose who saved a listing.
- If a saved listing is no longer public, keep the row and mark it unavailable.

## Listing views

Frontend seam: `recordCaseView` on open public detail, `viewCounts`.

Needed:

- `POST /cases/{number}/views` with a viewer session or account key
- Public `viewCount` on listing reads

Rules:

- Count an open detail once per viewer session.
- Do not count the owner, feed impressions, review previews, or rerenders.
- Hidden or closed listings do not increment.
- Missing count and zero are different. New listings start at 0.

## Tutor lifetime matches

Frontend seam: `tutorMatchCount(ownerId)`, public tutor activity line.

Core already records a successful match in `accept_application`: one `matches` row per accepted application, keyed by `tutor_user_id`. Count:

```sql
SELECT COUNT(*) FROM matches WHERE tutor_user_id = :tutor_user_id;
```

Rules:

- Count accepted matches, not applications, ratings, or completed lessons.
- Count across all of that tutor’s listings, including closed historical cases.
- Students do not show a public match counter.
- Never return private match rows, contact lines, or counterpart identities on a public profile.
- Pending or declined applications do not change the count. Accepting the same application twice must not increment twice.

## Writes still missing from the web client

- Authenticated create/update for student and tutor listings, including availability
- Public catalog that is not sample data
- Bookmark, view, and aggregate match endpoints above
- Server-side enforcement of the same Zod rules used in `lib/schemas.ts`
