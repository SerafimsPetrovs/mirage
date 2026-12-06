import { getCurrentUser } from "@/lib/auth";
import { resolveMediaPath, serveFile } from "@/lib/files";
import { warEpisodeAccess } from "@/lib/war";

/** War episode video: faction cuts for members only, the Chronicle by its free/paid rules. */
export async function GET(req: Request, ctx: { params: Promise<{ episodeId: string }> }) {
  const { episodeId } = await ctx.params;
  const user = await getCurrentUser();
  if (user?.kidsMode) return new Response("Not found", { status: 404 });
  const a = await warEpisodeAccess(user, episodeId);
  if (!a || !a.ep.videoUrl) return new Response("Not found", { status: 404 });
  if (!a.ok) return new Response("Locked", { status: 403 });
  const ref = a.ep.videoUrl;
  if (/^https?:\/\//.test(ref)) return Response.redirect(ref, 302);
  const full = resolveMediaPath(ref);
  if (!full) return new Response("Missing media", { status: 404 });
  return serveFile(full, req, { "Cache-Control": "private, max-age=3600" });
}
