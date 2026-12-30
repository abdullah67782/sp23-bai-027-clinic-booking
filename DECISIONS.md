# Rendering decisions

The Next.js app is in `web/`. The API it talks to is the midterm API in `backend/`.

| Page | Strategy | Reason |
|------|----------|--------|
| `/` | SSG (`force-static`) | The text is the same for everyone and needs no data, so it is built once and served as plain HTML. |
| `/resources` | SSR (`force-dynamic`, fetch with `no-store`) | The result depends on `q` and `page` in the URL, and availability changes with every booking, so each request reads fresh data. The search box and page links are plain HTML and work without client JavaScript. |
| `/resources/[id]` | ISR (`revalidate = 60`, `generateStaticParams`) | The doctor, room and time of a slot rarely change and many students open the same page, so it is cached. The next 20 slots are built ahead of time. A booking made here also calls `revalidatePath`, so the page does not keep showing a taken slot as free. |
| `/dashboard` | SSR page with a Client Component | The page belongs to one user, so it reads the session on every request. The form and list are a Client Component because they need TanStack Query, optimistic updates and form state. |
| `/staff` | SSR page with a Client Component | The role is checked again on the server for every request. The table is a Client Component because of its status buttons. |
| `/login` | SSR page with a Client Component | The page reads and checks `callbackUrl`, and the form needs client state for its messages. |
| `/forbidden` and the 404 pages | SSG | Fixed text. |

## Other choices

- **Server Components are the default.** Only the navigation bar, the forms, the two data lists, the error page and the
  providers are Client Components. The navigation bar reads the session in the browser, because reading it in the shared
  layout would make every page dynamic and remove SSG and ISR.
- **A cached detail page can be up to a minute old**, for example after a change made directly in the midterm app. This
  cannot cause a double booking: the API decides, inside a database transaction, and answers 409.
- **The browser never sees the API's access token.** It stays in the encrypted, HttpOnly NextAuth cookie. The browser
  calls Route Handlers under `/api`, and those call the API with the token.
- **`web/src/proxy.ts` is the middleware.** Next.js 16 renamed `middleware.ts` to `proxy.ts`. It sets the correlation ID
  and protects `/dashboard` and `/staff`. `/api/staff/*` and the `/staff` page check the role again themselves.
- **Slot detail 404:** an unknown id calls `notFound()`, which shows `web/src/app/resources/[id]/not-found.tsx`.
