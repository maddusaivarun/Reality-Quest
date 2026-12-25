# Reality Quest

Make decisions. Face consequences. Build your skills.

## Solo campaign

Choose School, College or Advanced to set your clock and default recommendations. All three modes can complete all eight districts. The original 30 missions retain their save IDs. Five numbers are reserved for crew play. The 75 new stories use IDs 36–110. The ten ranks range from Beginner to Reality Legend at 20,000 XP. Open Missions to search, view the rank ladder and filter by availability, bosses or secret missions. Clear seven bosses and reach 19,000 XP to play the finale. Certain badges and opening decisions unlock an extra ending.

The daily challenge earns 50 XP once per local date. Three distinct missions in a Monday–Sunday week earn 150 XP once. Daily play builds a streak. Solo progress and calendar checks are local, unsuitable for verified competition. On new missions, an optional NVIDIA goal after the opening decision can add 30 XP to the best score. Only a preset mission number, option index and difficulty leave the browser for this request. The server accepts only a fixed goal type and uses a built-in goal on provider failure.

## Arcade

Open [Arcade](https://reality-quest-peach.vercel.app/#arcade) or choose Play arcade on the guest home page. A first play creates an Explorer profile on this browser. Existing solo players keep their missions and XP.

### Mission games

Winning the first level adds an extra second decision to the linked mission, including a mission already in progress. In-game funds and hours stay inside each simulation. Choosing the unlocked action spends or earns campaign resources. Existing arcade records keep their original IDs.

- **01 · Festival Crew** — Assign volunteer hours to all three jobs by dragging or tapping. A coordinated move becomes available when rain hits.
- **02 · 72-Hour Wallet** — Allocate ₹10,000 across transport, meals and repairs. Rework the plan after an unexpected expense to unlock a projector reserve.
- **03 · Evidence Desk** — Compare fictional messages with original sources. Flag only altered fields to unlock an official correction.
- **07 · Market Rush** — Run a three-day stall. Adjust pricing and production to cover rent and avoid waste, then use a tested price in First customer.

### Quick challenges

- Solar Sprint supports lane taps, swipes, arrow keys and steering buttons. Collect enough power cells and keep at least one shield.
- Grid Rescue uses clockwise rotations to restore the power grid. Each hint costs 100 points and each turn over target costs 20, with a minimum winning score of 100.
- Beat Vault uses four pads, then six. Repeat three growing sequences with the pads or number keys. A third miss ends the attempt. Sound is optional.

Each game has 12 sequential levels. Each cleared level saves its best score up to 1,000 points. The first clear adds one skill point. XP equals 20 plus 10 per 250 points, with only the improvement credited on replay. The last level awards a badge. Unfinished attempts reset on reload. Scores are device-local and unsuitable for competitive rankings.

Run `npm test` for level and scoring checks. After `npm run build:vercel`, run `python tests/field_browser.py` and `python tests/arcade_browser.py` with Playwright Chromium installed to check gameplay and persistence.

## Deploy to Vercel

[Import Reality Quest](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fmaddusaivarun%2FReality-Quest) or use Add New → Project and select the existing GitHub repository to keep updates connected.

1. Use the repository root, Node.js 24.x and the committed vercel.json. Leave the build and output overrides off. The build command is `npm run build:vercel`. The build creates the static site and one API function together. Uploading dist alone omits the backend.
2. Connect a new [Turso Cloud database](https://vercel.com/marketplace/tursocloud/database) to the project. Ensure TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are available to the production environment. Use a separate database for previews. Choose a database near the Vercel function. Existing local player records are not transferred automatically.
3. For optional AI, confirm production access to the configured NVIDIA endpoint and model, then configure a fresh NVIDIA_PRODUCTION_API_KEY as a sensitive, production-only variable under Vercel Settings → Environment Variables. If your production-only Vercel secret is named NVIDIA_API_KEY, set NVIDIA_USE_PROJECT_KEY=true in Production to opt in. NVIDIA_PRODUCTION_API_KEY takes precedence, even when empty. Without a configured credential, solo play, adaptive goals and practice use built-in content. The development variable NVIDIA_API_KEY is ignored by production builds. The server reads this at runtime. Keep credentials out of VITE_ variables. Without it the practice room uses built-in content and admins can write missions manually.
4. Deploy or redeploy after connecting storage or changing environment variables. Leave DB_PATH, HOST, PORT, TRUST_PROXY and APP_ORIGIN unset on Vercel. The API uses the HTTPS request host for origin checks and campus links. Use the stable production domain to generate campus QR codes.
5. Visit `/healthz` on the deployed domain. Expect `{"status":"ok"}`. The first request creates tables and seeds 30 missions. Without database credentials, health reports `solo`. Players can complete 105 individual missions (35 per difficulty) and use the practice room. The browser stores one local journey per origin, including optional notes. Avoid shared devices and erase the journey from your profile when finished. Local scores never enter shared rankings. Online accounts, teams, staff tools and events require a database. In solo mode the practice API accepts only preset scenarios and selections. Configure provider spending limits and a shared rate limiter before high-volume use. Verify signup, a decision, refresh, sign-in from another device and a crew mission before inviting students.

To appoint the first admin, register your own account and confirm the exact lower-case handle in the database. In the private Turso SQL console run the statement below after substituting your verified handle. Reload the app to see Staff.

    UPDATE players SET role='Admin' WHERE handle='your_verified_handle';

Use Turso backups for hosted data. The local backup script only covers the on-disk database. For large shared campus networks configure shared traffic limits in front of the function, monitor database latency and review access, privacy and provider usage terms. The built-in application rate limits are per instance. A successful build does not verify a specific hosted database or AI key.

### Vercel package checks

Run `npm run build:vercel` and start a disposable libSQL server with an **empty** database on 127.0.0.1:38080. Run `node tests/vercel.mjs` to exercise the generated function against the local server. The test runs two instances, creates test accounts and checks progress, cookies, XP and multiplayer. Never point this test at production.

## Start locally

Install Node.js 24 LTS (24.14 or newer). Download the repository using **Code → Download ZIP** or clone it. Extract the ZIP to a writable directory. Windows users can run Start-Windows.cmd. The first installation needs internet for npm. On other platforms, or to rebuild, run these commands inside the extracted folder.

    npm ci
    npm run build
    npm start

Open http://127.0.0.1:3000 and register a nickname with a password of at least 10 characters. Use a second browser profile for crew play. Clear The festival favor on both accounts. Create a crew under Multiplayer, share its invitation code, and join on the other account. Keep both players online. Share clues and vote together. A tie requires changing a vote.

For administration, register first. From a trusted terminal in the same directory with the same DB_PATH, run the command below with your nickname. Reload and open Staff. There are no default admin credentials.

    node server/admin.ts your_nickname

Only promote accounts whose ownership you have verified. Admins can assign Teacher and Organizer roles. Both manage their own events. Use Staff → Create QR on a published mission, then Campus QR codes to download the image. A phone's camera opens the link. For phones, use a reachable HTTPS domain. A QR grants access to a mission and does not prove presence.

## Architecture and delivery

- React and TypeScript with Vite. The home scene uses original rendered artwork. World loads an interactive, rotatable Three.js map on demand with equivalent district buttons for keyboards and devices without WebGL.
- Express on Node 24 serves the built client and JSON API. Server-owned mission snapshots keep an attempt consistent across edits. SQLite transactions serialize votes, costs, rewards and membership changes. Sessions use random HttpOnly cookie tokens, stored as digests. Passwords use salted scrypt. Helmet, origin checks, Zod validation and IP rate limits are enabled.
- 30 missions across eight districts. Five are School, ten College, ten Advanced, plus five College co-op missions. Each has two decisions, a complication, skill changes and a time bonus. The opening favor unlocks an extra response in selected missions. Difficulty changes recommendations and the starting clock. Hours are simulated. Negative money is virtual credit. Low energy forces rest. The crew initiator sets the clock. Replays add only the improvement over your previous best XP for that mission. Each skill counts once per mission step.
- Player profiles include skill indicators, achievements, optional reflections, team history, last 50 completed runs and notification preferences. Leaderboards are opt-in. Events use invite codes, time windows, capacity, mission filters and team size. Event standings use the best XP per mission. Staff activity lists cumulative XP including retries.
- Truth Hunter offers safe fictional evidence. Startup Lab stores a venture brief. Career and startup scenarios reuse authored situations with the player's selected context. Crew cooperation uses private clues, sharing, a common wallet and revisable votes, without open chat.
- The mission editor uses validated JSON. Copy the structure of an existing mission. Use zero for no prerequisite, four clues for co-op or an empty list for solo play. Keep the first mission solo and accessible. The server rejects dependency cycles and prevents removing missions required by other quests or scheduled events. New missions start unpublished.

## Data and routes

See server/schema.sql. Players own sessions, skills, badges, reflections, inbox entries and unlocks. Teams link members and event entrants. Runs connect versioned mission data, participants, votes and decisions. Mission choices and consequences are embedded JSON. Rankings are queries. Reports and audit records support moderation.

The client uses one root URL with in-app navigation for Home, Register, Login, World, districts, Missions, Play, Startup, Multiplayer, Events, Rankings, Profile, Notifications and Staff. Reload restores the active run. Campus links use /?campus=CODE.

Health uses GET /healthz. Other API actions use POST /api/ followed by an action name with JSON. Public actions include state, preview, register, login and logout. Player actions include practice, start, choose, reflect, dismiss, profile, startup, create, join, leave, pool, enroll, board, scan, report and clear. Staff use panel and createEvent. Admin actions include draft, save, delete, publish, category, removeCategory, role, disable, qr, image and resolve.

## Deploy on a single host

Use persistent local storage and an HTTPS reverse proxy. Set APP_ORIGIN exactly to the public origin without a trailing slash. Replace the example domain below. The container listens on port 3000. Forward traffic from the proxy to the local port and ensure the volume is writable by the node user.

    docker build -t reality-quest .
    docker run -d --name quest --restart unless-stopped -p 127.0.0.1:3000:3000 -v quest-data:/data -e APP_ORIGIN=https://quest.example.org reality-quest
    docker exec quest node server/admin.ts your_nickname

Run the last command after registering. Use TRUST_PROXY=1 only behind exactly one trusted proxy which overwrites forwarded headers. Check GET /healthz for readiness. The app closes the HTTP listener and SQLite connection on shutdown. Create a verified snapshot from a trusted shell with the same DB_PATH. Use a new file name and keep backups off the public server.

    npm run backup -- /secure-backups/quest-01.sqlite

To restore, stop the server, preserve the entire old database directory including WAL files, and point DB_PATH to a fresh copy of the snapshot in a clean directory. Restart and verify player progress. Restrict file access to the service account. Backups contain player data and active session records. Test restoration before a live event.

| Variable | Purpose |
|---|---|
| NODE_ENV | production in Docker, requires HTTPS APP_ORIGIN |
| APP_ORIGIN | public HTTPS origin for cookies, origin checks and QR codes |
| HOST, PORT | default 127.0.0.1 and 3000, Docker binds 0.0.0.0 |
| DB_PATH | defaults to quest.sqlite, Docker uses /data/quest.sqlite |
| TRUST_PROXY | optional single trusted proxy setting |

All missions, choices, scoring and reflections run without external AI services. No model API key is required.

To use a local configuration file, copy .env.example to .env and start with `node --env-file=.env server/index.ts` after building. The normal npm start command loads the local .env file when present. Existing environment variables take precedence. Never commit real secrets.

## Verification and limits

Run npm test for fourteen Node checks, including seed validation, auth, persistence through restart, permission boundaries, QR codes, events and crew play. For browser testing install Python Playwright and Chromium, then run python tests/browser.py with CHROMIUM set to the browser executable. Tests create disposable databases.

The local production build, HTTP tests and Chromium flows at 390 and 1360 pixels passed during development. The Docker host, Windows launcher, physical phones and large concurrent events have not been verified. Vite reports the optional 3D chunk over 500 kB before compression. The app supports local SQLite or hosted Turso with periodic polling. It is intended for a supervised pilot. Before broad school deployment, add account recovery, retention and deletion controls, independent accessibility and safety review, load testing and monitoring. For horizontal scaling migrate to PostgreSQL, shared rate limits and push updates. Extend the short two-round missions with deeper career and venture-specific branches.

## Optional NVIDIA drafting for administrators

For development, configure NVIDIA_API_KEY on the server or in an ignored .env file. On Windows the launcher loads .env. For a manual start use node --env-file-if-exists=.env server/index.ts after building. Use only a fresh private key. Never paste keys into the editor or commit them.

Open Staff → Mission studio → Draft a mission with NVIDIA. Only the selected district, difficulty and skill are sent with a fixed prompt to NVIDIA Nemotron 3.5 Super VL. The server accepts validated prose only and supplies the game mechanics. Review for age suitability, accuracy and consistency before saving, then publish separately. Generating does not change the database. On provider errors use the manual editor. The hosted endpoint is intended for development. Confirm production licensing before enabling it on a public service.

## Practice Room and connection checks

In Missions → Practice room, choose Job interview, Investor pitch or Truth Hunter lab. Each session has three rounds of preset answers. The starting challenge follows the player's mode. Later rounds use prior feedback to select the next available challenge. The roleplay and feedback work without a provider. No XP or money is at stake.

If the environment-specific NVIDIA credential is configured, the server can request a short in-character follow-up and the next difficulty. It sends the preset role, mode, career where relevant, scripted question and selected response, and the bundled fictional poster for visual analysis. On a temporary 503 response, Truth Hunter can retry with fixed poster notes alone and labels the result accordingly. No player names, uploaded photos, private notes or real startup details are sent. Text and image generation are separate from score calculation. Built-in feedback remains available on errors. These are scripted exercises with optional generated dialogue, not open-ended chats or assessments of ability.

On Windows, run Start-NVIDIA.cmd with Node 24.14+ installed. A hidden PowerShell prompt accepts a fresh key for the current process only. A test draft consumes one provider request and is discarded. Open http://127.0.0.1:3000 after the check passes. Close the server to end the session. Start-Windows.cmd remains available without this test.

For a development check set NVIDIA_API_KEY privately and run npm run check:nvidia to verify an actual draft before starting the application. The check can consume quota. Do not set the key in client-side variables or repository files. Keep external services disabled until usage rights and student safety controls are approved. The existing GitHub Actions workflow uses no NVIDIA credentials and performs no deployment.


Run `npm run test:nvidia` on the server to verify the three Practice Room routes and admin draft saving through authenticated HTTP. This opt-in check uses a disposable database and real NVIDIA quota. It fails when any route falls back to built-in content. A 503 response is retried once within the same deadline if the requested delay is at most five seconds. No credentials are required for normal automated tests.
