/**
 * Stream source registry.
 *
 * SnapFlix does not host video: every entry here is a third-party embed player
 * that we drop into an iframe, keyed by the TMDB id we already have. Because
 * these providers rotate domains / die constantly, **this file is the only
 * place that should ever know a provider's URL**.
 *
 * Adding a source:
 *   1. Append an entry to `STREAM_PROVIDERS` (below).
 *   2. Fill in `build()` with the provider's documented embed URL.
 *   3. Set `tracksProgress: true` only if it postMessages `PLAYER_EVENT`
 *      envelopes (see `src/hooks/usePlayerEvents.ts`).
 *   4. Set `proxied: true` only if the player must be loaded through one of our
 *      own `/api/*` rewrite routes (currently just Bingr).
 *
 * Order matters: the first provider is the default when the visitor has no
 * saved preference.
 *
 * Last checked: 2026-12. Provider status changes weekly - see
 * `docs/stream-sources.md` for how to re-check and swap a domain.
 */

export type StreamMediaType = "movie" | "tv" | "anime";

/** Everything a provider needs to build one embed URL. */
export interface StreamMedia {
  type: StreamMediaType;
  /** TMDB id (all providers here accept TMDB ids). */
  id: string | number;
  /** TV/anime only. */
  season?: number;
  /** TV/anime only. */
  episode?: number;
  /** Resume position in seconds. Ignored by providers without a param for it. */
  startAt?: number;
}

export interface StreamProvider {
  id: string;
  label: string;
  /** Origin the player's postMessages come from. Used for event attribution. */
  origin?: `https://${string}`;
  /** Media types this provider can play. */
  supports: readonly StreamMediaType[];
  /** Builds the exact URL that goes into the iframe. */
  build: (media: StreamMedia) => string;
  /** Short one-liner shown in the source picker. */
  hint?: string;
  /** Loaded through one of our rewrite proxies instead of the raw origin. */
  proxied?: boolean;
  /** Emits PLAYER_EVENT postMessages we can turn into watch history. */
  tracksProgress?: boolean;
  /** Known to inject popup/interstitial ads inside the iframe. */
  ads?: boolean;
}

/** Appends only the params that actually have a value. */
const withQuery = (
  base: string,
  params: Record<string, string | number | boolean | undefined | null>,
): string => {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === false || value === "") continue;
    search.set(key, value === true ? "true" : String(value));
  }

  const query = search.toString();
  if (!query) return base;

  return `${base}${base.includes("?") ? "&" : "?"}${query}`;
};

/** Clamp a resume position to something worth sending (>=30s). */
const resumeSeconds = (startAt?: number): number | undefined => {
  if (!startAt || !Number.isFinite(startAt)) return undefined;
  const seconds = Math.floor(startAt);
  return seconds >= 30 ? seconds : undefined;
};

export const STREAM_PROVIDERS: readonly StreamProvider[] = [
  {
    id: "bingr",
    label: "Bingr",
    origin: "https://bingr.one",
    supports: ["movie", "tv", "anime"],
    proxied: true,
    tracksProgress: true,
    hint: "Ad-stripped via proxy · progress sync",
    build: ({ type, id, season, episode }) => {
      if (type === "movie") return `/api/bingr-clean/watch/movie/${id}`;
      if (type === "anime") return `/api/bingr-clean/watch/anime/${id}/${episode ?? 1}`;

      return `/api/bingr-clean/watch/tv/${id}/${season ?? 1}/${episode ?? 1}`;
    },
  },
  {
    id: "vidsrc",
    label: "VidSrc",
    origin: "https://vidsrc.sh",
    supports: ["movie", "tv", "anime"],
    ads: true,
    hint: "1080p · built-in episode picker",
    build: ({ type, id, season = 1, episode = 1, startAt }) => {
      const path = type === "movie" ? `/embed/movie/${id}` : `/embed/tv/${id}/${season}/${episode}`;

      return withQuery(`https://vidsrc.sh${path}`, {
        autoplay: 1,
        autonext: type === "movie" ? undefined : 1,
        startAt: resumeSeconds(startAt),
        ds_lang: "en",
      });
    },
  },
  {
    id: "2embed",
    label: "2Embed",
    origin: "https://www.2embed.cc",
    supports: ["movie", "tv", "anime"],
    ads: true,
    hint: "Large catalogue · soft subtitles",
    build: ({ type, id, season = 1, episode = 1 }) =>
      type === "movie"
        ? `https://www.2embed.cc/embed/movie/${id}`
        : `https://www.2embed.cc/embed/tv/${id}/${season}/${episode}`,
  },
  {
    id: "superembed",
    label: "SuperEmbed",
    origin: "https://multiembed.mov",
    supports: ["movie", "tv", "anime"],
    ads: true,
    hint: "10+ upstream servers",
    build: ({ type, id, season, episode }) =>
      withQuery("https://multiembed.mov/", {
        video_id: id,
        tmdb: 1,
        s: type === "movie" ? undefined : (season ?? 1),
        e: type === "movie" ? undefined : (episode ?? 1),
      }),
  },
  {
    id: "vidfast",
    label: "VidFast",
    origin: "https://vidfast.vc",
    supports: ["movie", "tv", "anime"],
    ads: true,
    hint: "Fast start · resume support",
    build: ({ type, id, season = 1, episode = 1, startAt }) => {
      const path = type === "movie" ? `/movie/${id}` : `/tv/${id}/${season}/${episode}`;

      return withQuery(`https://vidfast.vc${path}`, {
        autoPlay: true,
        startAt: resumeSeconds(startAt),
        nextButton: type === "movie" ? undefined : true,
        autoNext: type === "movie" ? undefined : true,
        sub: "en",
      });
    },
  },
  {
    id: "vidlink",
    label: "VidLink",
    origin: "https://vidlink.pro",
    supports: ["movie", "tv", "anime"],
    tracksProgress: true,
    hint: "Clean player · progress sync",
    build: ({ type, id, season = 1, episode = 1, startAt }) => {
      const path = type === "movie" ? `/movie/${id}` : `/tv/${id}/${season}/${episode}`;

      return withQuery(`https://vidlink.pro${path}`, {
        autoplay: true,
        nextbutton: type === "movie" ? undefined : true,
        startAt: resumeSeconds(startAt),
      });
    },
  },
  {
    id: "vidking",
    label: "VidKing",
    origin: "https://www.vidking.net",
    supports: ["movie", "tv", "anime"],
    tracksProgress: true,
    hint: "Progress sync · episode selector",
    build: ({ type, id, season = 1, episode = 1, startAt }) => {
      const path = type === "movie" ? `/embed/movie/${id}` : `/embed/tv/${id}/${season}/${episode}`;

      return withQuery(`https://www.vidking.net${path}`, {
        color: "e50914",
        autoPlay: true,
        progress: resumeSeconds(startAt),
        nextEpisode: type === "movie" ? undefined : true,
        episodeSelector: type === "movie" ? undefined : true,
      });
    },
  },
];

/** Default provider when the visitor has no saved preference. */
export const DEFAULT_STREAM_PROVIDER_ID = STREAM_PROVIDERS[0].id;

/** Providers able to play the given media type, in preference order. */
export const getStreamProviders = (type: StreamMediaType): StreamProvider[] =>
  STREAM_PROVIDERS.filter((provider) => provider.supports.includes(type));

export const getStreamProvider = (id?: string | null): StreamProvider | undefined =>
  id ? STREAM_PROVIDERS.find((provider) => provider.id === id) : undefined;

/**
 * Resolves the iframe URL for a provider, falling back to the default provider
 * when the requested one is unknown or cannot play this media type.
 */
export const buildStreamUrl = (id: string | null | undefined, media: StreamMedia): string => {
  const requested = getStreamProvider(id);
  const provider =
    requested && requested.supports.includes(media.type)
      ? requested
      : (getStreamProvider(DEFAULT_STREAM_PROVIDER_ID) ?? STREAM_PROVIDERS[0]);

  return provider.build(media);
};
