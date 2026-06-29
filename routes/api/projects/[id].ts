import { define } from "@/utils.ts";
import { getSession } from "@/server/sdk.ts";
import { getSessionId } from "@/server/session.ts";

export const handler = define.handlers({
  async POST(ctx) {
    const sid = getSessionId(ctx.req);
    const session = sid ? getSession(sid) : null;
    if (!session) {
      return new Response("Unauthorized", { status: 401 });
    }
    const id = ctx.params.id;
    const url = new URL(ctx.req.url);
    const org = url.searchParams.get("org") ?? "";
    try {
      await session.projects.delete([id]);
      return new Response(null, {
        status: 302,
        headers: { Location: `/projects?org=${org}` },
      });
    } catch (e) {
      return new Response(
        `Delete failed: ${e instanceof Error ? e.message : String(e)}`,
        { status: 500 },
      );
    }
  },
});