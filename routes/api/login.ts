import { define } from "@/utils.ts";
import { loginWithAccessToken, newSessionId } from "@/server/sdk.ts";
import { setSessionCookie } from "@/server/session.ts";

export const handler = define.handlers({
  async POST(ctx) {
    const form = await ctx.req.formData();
    const accessToken = String(form.get("accessToken") ?? "").trim();
    if (!accessToken) {
      return new Response("Missing access token", { status: 400 });
    }
    const sessionId = newSessionId();
    try {
      await loginWithAccessToken(sessionId, accessToken);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      return new Response(`Login failed: ${message}`, { status: 401 });
    }
    return new Response(null, {
      status: 302,
      headers: {
        Location: "/projects",
        "Set-Cookie": setSessionCookie(sessionId),
      },
    });
  },
});