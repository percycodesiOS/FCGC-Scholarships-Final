import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const wranglerJsonPath = path.resolve(process.cwd(), "dist/server/wrangler.json");
if (existsSync(wranglerJsonPath)) {
  const cfg = JSON.parse(readFileSync(wranglerJsonPath, "utf8"));
  if ("legacy_env" in cfg) {
    delete cfg.legacy_env;
    writeFileSync(wranglerJsonPath, JSON.stringify(cfg), "utf8");
    console.log("[postbuild] Removed deprecated legacy_env from dist/server/wrangler.json");
  }
}
