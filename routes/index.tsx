import { define } from "@/utils.ts";
import { getSessionId } from "@/server/session.ts";
import { getSession } from "@/server/sdk.ts";

export const handler = define.handlers({
  GET(ctx) {
    const sid = getSessionId(ctx.req);
    if (sid && getSession(sid)) {
      return new Response(null, {
        status: 302,
        headers: { Location: "/projects" },
      });
    }
    return new Response(null, { status: 200 });
  },
});

export default define.page(() => <LoginPage />);

function LoginPage() {
  return (
    <section>
      <h2>Sign in</h2>
      <p>Authenticate with a Bitwarden access token.</p>
      <form method="post" action="/api/login">
        <label>
          Access token
          <input
            type="password"
            name="accessToken"
            required
            autocomplete="off"
          />
        </label>
        <button type="submit">Sign in</button>
      </form>
    </section>
  );
}