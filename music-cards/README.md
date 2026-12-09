# Music cards for X — beta

Independent experimental app. The original GitHub Pages converter and music-test proof of concept are unchanged.

## Deploy (no API key, database, or custom domain needed)

1. Sign in at https://dash.cloudflare.com/ and open Workers & Pages.
2. Create a Worker with the Hello World starter. Choose a name such as music-cards.
3. Deploy the starter. Open Edit code, replace the contents of its JavaScript file with the complete worker.js in this folder, then select Deploy.
4. Open your public workers.dev URL. Make sure Cloudflare Access is not enabled on this public test Worker.
5. Paste https://open.spotify.com/track/3bfTSV0uyxEVz8RAU8Nj6c and generate a link. Open the generated link, then post it to X and confirm artwork and playback in the tweet. Test desktop and mobile separately.

Alternative: from this directory run npx wrangler login and npx wrangler deploy. The provided wrangler.jsonc supports that workflow. The Worker name must match any dashboard project when connecting the repo for automatic deploys.

## Routes

- / : generator, also a shareable Player Card
- /generator : embedded generator
- /track/:id, /album/:id, /playlist/:id : server-rendered per-item card metadata
- /player/:type/:id : official Spotify embed
- /api/:type/:id : Spotify oEmbed metadata for the generator

Only canonical open.spotify.com URLs and Spotify URIs are accepted. No short-link resolution yet. Missing or undersized artwork falls back to the original generic icon. The public oEmbed response does not guarantee an artist field; only a returned author_name is used. Playback, preview duration and availability remain under Spotify's control. No audio is downloaded, copied or hosted by this app. The Worker does not explicitly store user data or implement tracking, but Cloudflare and Spotify have their own policies and may process requests. Review platform terms and publish appropriate privacy information before broad release. Free tier is subject to Cloudflare's limits.

## Validation

Local pure-function checks cover URL parsing, rejected hosts and invalid IDs, metadata and HTML escaping, artwork validation, and card/iframe construction. Live Worker deployment, network requests, X approval/rendering on the new hostname, clipboard permissions, and actual audio playback are not yet verified. The existing GitHub Pages proof of concept is known to work on the user's tested X client, but this does not guarantee identical results on workers.dev or every client.
