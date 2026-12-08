// Runtime configuration for this Jellyfin Rewind instance.
//
// Every value is optional, values set here override the defaults that were
// baked in at build time (VITE_TARGET_YEAR, VITE_DEFAULT_SERVER_URL,
// VITE_LOCK_SERVER_URL). See the README for details.
//
// The Docker image regenerates this file on container start if any of the
// TARGET_YEAR, DEFAULT_SERVER_URL or LOCK_SERVER_URL environment variables
// are set. Otherwise you can edit (or mount) it by hand.
window.__JELLYFIN_REWIND_CONFIG__ = {
  // targetYear: 2026,
  // defaultServerUrl: "https://jellyfin.example.com",
  // lockServerUrl: true,
};
