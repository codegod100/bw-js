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
    const form = await ctx.req.formData();
    const name = String(form.get("name") ?? "").trim();
    const organizationId = String(form.get("organizationId") ?? "").trim();
    if (!name || !organizationId) {
      return new Response("Missing fields", { status: 400 });
    }
    try {
      const project = await session.projects.create(name, organizationId);
      return new Response(null, {
        status: 302,
        headers: { Location: `/projects?org=${organizationId}&created=${project.id}` },
      });
    } catch (e) {
      return new Response(
        `Create failed: ${e instanceof Error ? e.message : String(e)}`,
        { status: 500 },
      );
    }
  },
});