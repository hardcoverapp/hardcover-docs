# Changelog

Changes to `@hardcover/sdk`, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). Before 1.0, a minor version (0.2.0)
may rename or remove things; each one is listed here with what to change.

## 0.1.3 - 2026-12-17

### Added

- **`books.growth({ window, limit, offset })`.** The fastest growing books over
  a rolling `"week"`, `"month"` or `"year"`, ranked by Hardcover. Each entry
  has its book, the readers gained, the counts at the start and now, and the
  daily history. `since` and `asOf` give the days the ranking covers. At most
  100 per call; page on with `offset`. Scopes: `read:catalog`.

  ```ts
  const { items, since, asOf } = await hc.books.growth({ window: "week", limit: 10 });
  for (const g of items) console.log(g.book.title, `+${g.gained}`);
  ```

### Fixed

- **`client.rateLimit.daily` is left out when there's no daily budget.** With
  only the older `X-RateLimit-*` headers, it was an empty object. Hardcover
  now leaves the daily headers out for apps whose requests don't count
  against a daily budget, so check for `daily` before reading it.

### Changed

- API snapshot refreshed from production. New fields come with the types,
  e.g. `editions.no_isbn` and `images.frame_count`; nothing the SDK sends
  changed.

## 0.1.2 - 2026-12-03

### Breaking

- **`books.getMany` returns `{ items, missing }`.** It returned the books as an
  array and skipped ids with no book, so you couldn't tell which were missing.
  `missing` now lists them. A failed request still throws, so an id is never in
  `missing` because of a dropped connection. To update:

  ```ts
  const books = await hc.books.getMany(ids); // before
  const { items: books } = await hc.books.getMany(ids); // now
  ```

  We try to keep breaking changes to minor versions (0.2.0). This one comes
  earlier so fewer apps have to change.

### Added

- **SDK header.** Every request, OAuth included, carries
  `X-Hardcover-Client: hardcover-sdk-typescript/<version>`. Browsers don't let
  `fetch` set User-Agent, so this is how Hardcover sees SDK calls from web
  apps too.
- **`lists.setEdition(listId, bookId, editionId)`.** Changes the edition a book
  on a list shows, or `null` for the book's default edition. The server only
  accepts an edition of that book.
- **Many authors or series at once.** `authors.getMany(ids)` and
  `series.getMany(ids)` return full records in the order you pass their ids, and
  the ids with none, as `{ items, missing }`, in one request per 100 ids.
- **Author country.** `authors.get` and `authors.getBySlug` return `country`
  (`id`, `name`, `code2`), or null when none is set.
- **`likedByMe` on activities.** Every activity from `forUser`, `forBook` and
  `following` says whether the signed-in reader liked it, for a filled heart.
  It's in the same request. `forUser` and `forBook` need `read:me:content` for
  it (`following` already did); without that scope it's `null` and nothing
  else changes.

### Changed

- **Your User-Agent, as given.** When you pass `userAgent`, it's sent as is
  instead of with ` hardcover-sdk-typescript/<version>` appended, since the
  new header already names the SDK. Without one, User-Agent is still
  `hardcover-sdk-typescript/<version>`.

### Fixed

- **Ratings distribution, typed and in order.** `RatingCount`'s `rating` and
  `count` are no longer optional (the site always writes both), and
  `ratingsDistribution` now really is lowest first, as documented; the site
  stores it in no particular order. It still lists only star values someone
  gave, so fill in the missing steps with zero for a histogram.

- **`prompts.delete` works again.** The API replaced the table delete it used
  with a `delete_prompt` action. A missing prompt, or one that isn't yours,
  still throws `NotFoundError`. The server now refuses prompts with more than
  10 answers, or that other readers have answered or bookmarked, as
  `ActionError` with its reason.
- **Small percent steps save.** `reads.setProgress({ percent })` sends the
  percent along with the page or second it converts to, so the server keeps
  it as typed. Before, a 1% step on a short book could round to the same page
  and not change anything.
- **`books.getMany` past 1,000 ids.** The API returns at most 1,000 books at a
  time and cuts the rest without an error, so ids past that looked like books
  that don't exist. It now asks for 1,000 at a time, and for a repeated id once.
- **A percent under 100 never finishes a book.** On a book under 100 pages,
  `reads.setProgress({ percent: 99 })` rounded up to the last page, which
  marked the book Read. It now stops one page (or second) short, like the
  site. Some percents were also a page high, such as 7% of 100 pages saving
  page 8.

## 0.1.1 - 2026-10-29

More of what the site shows, typed, and one naming fix. Nothing is removed;
the deprecated keys below still work.

### Added

- **Similar books.** `books.similar(bookId, { limit, offset })` returns the
  site's "Similar books", most similar first, up to 100. `updatedAt` is null
  until the site has built the book's list, so an empty page then means "not
  built yet", not "no matches".
- **Ratings histogram.** Book details (`books.get()`, `books.getBySlug()`)
  include `ratingsDistribution`: how many ratings the book has at each star
  value, as `{ rating, count }[]` (new `RatingCount`). It's `[]` when nobody
  has rated the book.
- **Banner images.** Book details include `cachedHeaderImage`, and user
  profiles (including `me.get()`) include `cachedCover`. Both are
  `CachedImage`, and `{}` when there's no banner, which is most of the time.
- **A reader's genres.** User profiles include `cachedGenres`, their most-read
  genres with a count each (new `CachedGenre`).
- **Quiet imports.** `library.add(bookId, { imported: true })` adds a book
  without posting it to followers' feeds, for bulk imports and syncs (new
  `LibraryAddOptions`). The Goodreads import example uses it.
- **Staff flag.** User profiles include `admin`, true for Hardcover staff, for
  showing the site's "Team" badge.
- **More typed JSON columns.** `cachedSimilarBookIds` on books and
  `cachedBookIds` on vibes are `number[]` for anyone who selects them with
  `request()` or `graphql()`. A search hit's `featuredSeries` is typed (new
  `SearchFeaturedSeries`) instead of `Record<string, unknown>`.

### Changed

- **camelCase inside JSON columns.** A few JSON columns store snake_case keys.
  Each now also arrives in camelCase, so the same data reads the same
  everywhere, including search hits:

  | Column | Was | Now |
  |---|---|---|
  | Images (`cachedImage`, `cachedHeaderImage`, `cachedCover`, author images) | `color_name` | `colorName` |
  | `cachedContributors` | `contributor_role_id`, `_name`, `_blurb` | `contributorRoleId`, `contributorRoleName`, `contributorRoleBlurb` |
  | `cachedContributors` | `contributor_specialization_id`, `_name`, `_blurb` | `contributorSpecializationId`, `contributorSpecializationName`, `contributorSpecializationBlurb` |
  | `cachedFeaturedSeries.series` | `books_count`, `primary_books_count` | `booksCount`, `primaryBooksCount` |

- The repository moved to
  [hardcoverapp/hardcover-sdk](https://github.com/hardcoverapp/hardcover-sdk)
  (it was `community-sdk`); the package's links point there.
- The README and the package's homepage link to the
  [documentation](https://docs.hardcover.app/sdk/typescript/) rather than the
  repository.

### Deprecated

- **The snake_case keys in the table above.** They still arrive next to the
  camelCase ones, so nothing breaks, and your editor marks them as deprecated.
  A later minor release removes them. To update, switch to the camelCase
  names, for example `book.cachedImage.color_name` to
  `book.cachedImage.colorName`.

## 0.1.0 - 2026-10-22

The first release.

### Added

- **Client.** `HardcoverClient` with a personal access token or an OAuth
  session. Typed resources: `me`, `library`, `reads`, `lists`, `search`,
  `books`, `authors`, `series`, `journal`, `goals`, `vibes`, `prompts`,
  `users`, `likes`, `activities`, `notifications`.
- **Any operation.** `request(operations.X, variables)` runs a built-in
  operation with typed results; `graphql(query)` runs any query your token's
  scopes allow, with the same auth, retries and errors.
- **OAuth sign-in** (`@hardcover/sdk/oauth`): browser sign-in with PKCE,
  device codes for TVs and command-line tools, and OpenID Connect. The session
  refreshes tokens before they expire, never spends a refresh token twice,
  stores each new pair before using it, and calls `onSignedOut` once when the
  user needs to sign in again. Tokens go wherever you choose (`secureStore`
  for Keychain and Keystore, `memoryStore`, or your own).
- **Reading stats** (`@hardcover/sdk/stats`): books, reads, pages, listening
  time, ratings, formats, genres, moods, authors and reads per month for a
  year, a month, a custom range or a reader's whole history, counted the way
  the Stats page on hardcover.app counts them.
- **Rate limits.** The client paces itself from the API's headers, backs off
  when other apps share the budget, and can send concurrent reads as one
  request (`batch: true`).
- **Errors.** One typed error per failure: `ScopeError` names the missing
  scopes, `RateLimitError` says how long to wait, `SignedOutError` means show
  sign-in, and more. Reads are retried after network and server errors; writes
  are never sent twice.
- **Paging.** List methods return pages (`items`, `limit`, `offset`,
  `hasMore`) and never ask for more than the API returns for that list, so
  `hasMore` stays right when you ask for a large page. `allPages(...)` walks
  every page of any list method for you.
- **Incremental sync.** `library.changes()` returns what changed since a
  cursor, and can report removed entries.
- **Testing.** `MockTransport` (`@hardcover/sdk/testing`) drives a real client
  with canned responses.
- **Editor help.** Every method, resource, option and error explains itself on
  hover, including the scopes it needs, with links to the API docs.

### Notes

- Runs on Node 22.12+, browsers, Deno, Bun and React Native (Hermes). ES
  modules only; CommonJS code on Node 22.12+ can `require()` it.
- No runtime dependencies.
- Stats count pages and time from finished books, so readers who log daily
  progress may see different page totals on hardcover.app.
