import {
  buildStreamUrl,
  getStreamProvider,
  getStreamProviders,
  type StreamMedia,
  type StreamMediaType,
} from "@/config/streams";
import { PlayersProps } from "@/types";

/**
 * Turns the provider registry (`src/config/streams.ts`) into the `PlayersProps`
 * shape the player UI already understands.
 *
 * @param media - Media type, TMDB id, season/episode and optional resume position.
 * @returns {PlayersProps[]} - Every provider that can play this media, in priority order.
 */
export const getPlayers = (media: StreamMedia): PlayersProps[] =>
  getStreamProviders(media.type).map((provider, index) => ({
    id: provider.id,
    title: provider.label,
    source: buildStreamUrl(provider.id, media),
    origin: provider.origin,
    recommended: index === 0,
    fast: Boolean(provider.hint?.toLowerCase().includes("fast")),
    ads: Boolean(provider.ads),
    resumable: Boolean(provider.tracksProgress),
    tracksProgress: Boolean(provider.tracksProgress),
    hint: provider.hint,
  }));

/**
 * Generates a list of movie players with their respective titles and source URLs.
 *
 * @param {string | number} id - The TMDB ID of the movie to be embedded.
 * @param {number} [startAt] - The start position in seconds. Optional.
 * @returns {PlayersProps[]} - An array of objects with the player title and source URL.
 */
export const getMoviePlayers = (id: string | number, startAt?: number): PlayersProps[] =>
  getPlayers({ type: "movie", id, startAt });

/**
 * Generates a list of TV show players with their respective titles and source URLs.
 *
 * @param {string | number} id - The TMDB ID of the TV show.
 * @param {number} season - The season number.
 * @param {number} episode - The episode number.
 * @param {number} [startAt] - The start position in seconds. Optional.
 * @returns {PlayersProps[]} - An array of objects with the player title and source URL.
 */
export const getTvShowPlayers = (
  id: string | number,
  season: number,
  episode: number,
  startAt?: number,
): PlayersProps[] => getPlayers({ type: "tv", id, season, episode, startAt });

/**
 * Generates a list of anime players. Anime is catalogued as TV on TMDB, so
 * providers without a dedicated anime route get the season 1 episode N URL.
 *
 * @param {string | number} id - The TMDB ID of the anime.
 * @param {number} episode - The episode number.
 * @param {number} [startAt] - The start position in seconds. Optional.
 * @returns {PlayersProps[]} - An array of objects with the player title and source URL.
 */
export const getAnimePlayers = (
  id: string | number,
  episode: number,
  startAt?: number,
): PlayersProps[] => getPlayers({ type: "anime", id, season: 1, episode, startAt });

export { buildStreamUrl, getStreamProvider, getStreamProvider as getProvider };

export type { StreamMedia, StreamMediaType };
