// A logo as it was fetched, or null when the site has none; kept for a while either way.
export type CachedLogo = {
  logo: { bytes: Uint8Array; contentType: string } | null;
  fetchedAt: number;
};
