import { defineConfig } from "vite";
import { seeds } from "./server/content.ts";

// The public catalog may be explored while the server restores a session.
// Keep crew intelligence and crew branches on the server.
const catalog = seeds.map(({ clues, responses, twist, ...mission }, i) => ({
  ...mission,
  ...(!clues.length ? { responses, twist } : {}),
  id: i + 1,
  team: !!clues.length,
  locked: !!mission.requires,
  done: false,
}));
export default defineConfig({
  // Serve fonts as same-origin files under the production content policy.
  build: { assetsInlineLimit: 0 },
  define: {
    __DEVICE_ONLY__: JSON.stringify(
      process.env.VERCEL === "1" && !process.env.TURSO_DATABASE_URL,
    ),
    __QUEST_CATALOG__: JSON.stringify(catalog),
  },
});
