import { define } from "@/utils.ts";
import { clearSessionCookie, getSessionId } from "@/server/session.ts";
import { logout } from "@/server/sdk.ts";

export const handler = define.handlers({
  POST(ctx) {
    const sid = getSessionId(ctx.req);
    if (sid) logout(sid);
    return new Response(null, {
      status: 302,
      headers: {
        Location: "/",
        "Set-Cookie": clearSessionCookie(),
      },
    });
  },
});