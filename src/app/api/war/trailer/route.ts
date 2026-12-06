import path from "node:path";
import { resolveMediaPath, serveFile } from "@/lib/files";

/** Public teaser for the home banner: drop the finished file at storage/videos/war/trailer.mp4. */
export async function GET(req: Request) {
  const full = resolveMediaPath("storage:" + path.posix.join("videos", "war", "trailer.mp4"));
  if (!full) return new Response("Not found", { status: 404 });
  return serveFile(full, req, { "Cache-Control": "public, max-age=3600" });
}
