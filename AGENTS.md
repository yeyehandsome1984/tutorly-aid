# Project rules

- Every RLS policy that calls `public.has_role` must be `TO authenticated`. Why: `anon` has no execute right on `has_role`, so a policy open to `public`/`anon` would error for visitors.
- Public storage buckets get no broad SELECT policy on `storage.objects`; files are read by public URL and only admins may list. Why: a broad SELECT policy lets anyone enumerate files.
- Edge functions escape all request values before putting them in HTML email and never log visitor details. Why: public callers control those values.
- `bun.lock` (text) is the lockfile; after dependency changes also refresh `package-lock.json` with `npm install --package-lock-only --ignore-scripts`. Why: the dependency scanner reads text lockfiles and both must agree.
