"use client";

import {
  buildStreamUrl,
  DEFAULT_STREAM_PROVIDER_ID,
  getStreamProvider,
  getStreamProviders,
  type StreamMedia,
  type StreamMediaType,
  type StreamProvider,
} from "@/config/streams";
import { useCallback, useEffect, useMemo, useState } from "react";

/** Where the visitor's preferred source is remembered (per browser, not per title). */
const SOURCE_STORAGE_KEY = "snapflix_stream_source";

interface UseStreamSourceResult {
  /** Providers that can play this media type, in priority order. */
  providers: StreamProvider[];
  /** Currently selected provider. */
  provider: StreamProvider;
  sourceId: string;
  /** Selects and remembers a provider. */
  setSourceId: (id: string) => void;
  /** URL for the iframe. Recomputes when the source, media or resume point changes. */
  embedUrl: string;
  /** True once the stored preference has been applied (prevents iframe flicker on hydration). */
  ready: boolean;
}

/**
 * Keeps the selected stream source in sync across the player, the picker and
 * localStorage, and derives the iframe URL from it.
 */
export function useStreamSource(media: StreamMedia): UseStreamSourceResult {
  const mediaType: StreamMediaType = media.type;
  const providers = useMemo(() => getStreamProviders(mediaType), [mediaType]);

  const [sourceId, setSourceIdState] = useState<string>(DEFAULT_STREAM_PROVIDER_ID);
  const [ready, setReady] = useState(false);

  // Apply the stored preference after mount so server and client markup match.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(SOURCE_STORAGE_KEY);
      const provider = getStreamProvider(stored);

      if (provider && provider.supports.includes(mediaType)) {
        setSourceIdState(provider.id);
      }
    } catch {
      // Storage unavailable (private mode / quota) - stick with the default.
    }

    setReady(true);
  }, [mediaType]);

  const setSourceId = useCallback((id: string) => {
    setSourceIdState(id);

    try {
      localStorage.setItem(SOURCE_STORAGE_KEY, id);
    } catch {
      // Non-fatal: the choice just won't survive a reload.
    }
  }, []);

  const provider =
    providers.find((item) => item.id === sourceId) ??
    getStreamProvider(DEFAULT_STREAM_PROVIDER_ID) ??
    providers[0];

  const embedUrl = buildStreamUrl(provider.id, {
    ...media,
    // Providers without a resume param simply ignore it.
    type: mediaType,
  });

  return { providers, provider, sourceId: provider.id, setSourceId, embedUrl, ready };
}
