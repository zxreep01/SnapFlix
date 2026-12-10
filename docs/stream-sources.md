# Stream sources

SnapFlix never hosts or serves video. Every player on `/watch/*` is a third-party
embed page loaded in an `<iframe>` and keyed by the TMDB id we already have from
the catalog.

- **Registry (single source of truth):** `src/config/streams.ts`
- **Player list helpers:** `src/utils/players.ts`
- **Selection + persistence:** `src/hooks/useStreamSource.ts`
- **UI:** `src/components/ui/player/SourcePicker.tsx`
- **Progress / history:** `src/hooks/usePlayerEvents.ts`

The visitor's choice is stored under the `snapflix_stream_source` localStorage
key, so switching to a provider sticks across titles until they change it again.

## What is wired up today

Order = priority. The first entry is also the default for new visitors.

| # | id | Embed URL | Resume param | Sends progress events | Own proxy | Ads |
|---|----|-----------|--------------|-----------------------|-----------|-----|
| 1 | `bingr` | `/api/bingr-clean/watch/...` (proxied `bingr.one`) | – | yes | yes | stripped by our proxy |
| 2 | `vidsrc` | `vidsrc.sh/embed/movie/{tmdb}` · `/embed/tv/{tmdb}/{s}/{e}` | `startAt` | no | – | yes |
| 3 | `2embed` | `www.2embed.cc/embed/movie/{tmdb}` · `/embed/tv/{tmdb}/{s}/{e}` | – | no | – | yes |
| 4 | `superembed` | `multiembed.mov/?video_id={tmdb}&tmdb=1&s=&e=` | – | no | – | yes |
| 5 | `vidfast` | `vidfast.vc/movie/{tmdb}` · `/tv/{tmdb}/{s}/{e}` | `startAt` | not parsed yet | – | yes |
| 6 | `vidlink` | `vidlink.pro/movie/{tmdb}` · `/tv/{tmdb}/{s}/{e}` | `startAt` | yes | – | low |
| 7 | `vidking` | `www.vidking.net/embed/movie/{tmdb}` · `/embed/tv/{tmdb}/{s}/{e}` | `progress` | yes | – | low |

`startAt` / `progress` are filled from the local watch history (see
`findResumePosition()` in `src/hooks/useWatchHistory.ts`) — only when the saved
position is past 30s and before 95% of the runtime.

Anime is catalogued as a TV show on TMDB, so providers without a dedicated anime
route get `/tv/{tmdb}/1/{episode}`.

## Adding a source

1. Append an entry to `STREAM_PROVIDERS` in `src/config/streams.ts`:

```ts
{
  id: "mysource",
  label: "My Source",
  origin: "https://my-source.example",
  supports: ["movie", "tv", "anime"],
  ads: true,
  hint: "1080p · what it is good at",
  build: ({ type, id, season = 1, episode = 1, startAt }) => {
    const path = type === "movie" ? `/movie/${id}` : `/tv/${id}/${season}/${episode}`;
    return withQuery(`https://my-source.example${path}`, {
      autoplay: true,
      startAt: resumeSeconds(startAt),
    });
  },
}
```

2. That's it — the picker, persistence, iframe URL and (if the player speaks
   `{ type: "PLAYER_EVENT", data: { ... } }`) the watch-history sync pick it up
   automatically. The generic normaliser in `usePlayerEvents` accepts
   `currentTime`/`timestamp`, `duration`, `progress` and `mediaId`/`mtmdbId`/
   `tmdbId`/`id`, so most players need no adapter at all.
3. If the player only works behind a rewrite proxy, add a route under
   `src/app/api/*` (like `bingr-clean`) and set `proxied: true`.

## Checking a provider is alive

Providers rotate domains constantly — assume anything older than a couple of
months is stale until you check it.

```bash
# 1. DNS + status code (TMDB 603 = The Matrix, 1396 = Breaking Bad)
curl -sS -o /dev/null -w "%{http_code}\n" https://vidsrc.sh/embed/movie/603
curl -sS -o /dev/null -w "%{http_code}\n" https://www.2embed.cc/embed/tv/1396/1/1

# 2. Does the page actually contain a player?
curl -sS https://vidfast.vc/movie/603 | grep -c "iframe\|m3u8"
```

Reading the results:

- **403 / Cloudflare challenge from `curl`** does *not* mean the provider is
  dead. `multiembed.mov` and friends only answer real browsers. Load it as an
  iframe in a browser before removing it.
- **200 with no player markup** usually means it is a client-rendered SPA — fine
  for a direct iframe, useless for server-side scraping.
- **Empty response / DNS failure** means gone. Replace the domain.

## Rules of thumb

- **Never add `sandbox` to the iframe.** VidFast and VidLink detect it on load
  (`window.frameElement.sandbox`) and refuse to play. Our `AdShield` only runs
  in our own document, so third-party iframes fall back to the browser's popup
  blocker — that is why the picker marks those sources `ADS`.
- **Prefer providers with progress events.** Without them there is no resume and
  no "Continue Watching" entry for that session.
- **Known dead (do not re-add without re-checking):** `vidsrc.xyz`, `vidsrc.cx`,
  `vidsrc.me` (redirects to `vidsrc.sh`), `vidsrc.cc`, `embed.su`,
  `player.videasy.*` (shut down), `smashystream`, `vidbinge.to`,
  `vidfast.pro` (301s to `vidfast.vc`).

## Legal

These are unlicensed third-party embed services. Embedding them means
redistributing someone else's content without a licence, and several of them
appear on rights-holder enforcement lists. Keep that in mind before exposing a
deployment publicly.
