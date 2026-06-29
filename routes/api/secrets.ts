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
    const organizationId = String(form.get("organizationId") ?? "").trim();
    const key = String(form.get("key") ?? "").trim();
    const value = String(form.get("value") ?? "");
    const note = String(form.get("note") ?? "");
    const projectId = String(form.get("projectId") ?? "").trim();
    if (!organizationId || !key) {
      return new Response("Missing fields", { status: 400 });
    }
    const projectIds = projectId ? [projectId] : [];
    try {
      await session.secrets.create(key, value, note, projectIds, organizationId);
      return new Response(null, {
        status: 302,
        headers: { Location: `/secrets?org=${organizationId}` },
      });
    } catch (e) {
      return new Response(
        `Create failed: ${e instanceof Error ? e.message : String(e)}`,
        { status: 500 },
      );
    }
  },
});