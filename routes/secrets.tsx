import { page } from "fresh";
import { define } from "@/utils.ts";
import { getSession } from "@/server/sdk.ts";
import { getSessionId } from "@/server/session.ts";

interface SecretIdentifier {
  id: string;
  organizationId: string;
  key: string;
}

interface Project {
  id: string;
  name: string;
  organizationId: string;
}

export const handler = define.handlers({
  async GET(ctx) {
    const sid = getSessionId(ctx.req);
    const session = sid ? getSession(sid) : null;
    if (!session) {
      return new Response(null, {
        status: 302,
        headers: { Location: "/" },
      });
    }
    const url = new URL(ctx.req.url);
    const organizationId = url.searchParams.get("org") ?? "";
    let secrets: SecretIdentifier[] = [];
    let projects: Project[] = [];
    let error: string | null = null;
    if (organizationId) {
      try {
        const [s, p] = await Promise.all([
          session.secrets.list(organizationId),
          session.projects.list(organizationId),
        ]);
        secrets = (s.data ?? []) as SecretIdentifier[];
        projects = (p.data ?? []) as Project[];
      } catch (e) {
        error = e instanceof Error ? e.message : String(e);
      }
    }
    return page({ organizationId, secrets, projects, error });
  },
});

export default define.page<typeof handler>(function SecretsPage({ data }) {
  const org = data?.organizationId ?? "";
  return (
    <section>
      <h2>Secrets</h2>
      <form method="get" action="/secrets">
        <label>
          Organization ID
          <input type="text" name="org" value={org} required />
        </label>
        <button type="submit">Load</button>
      </form>

      <h3>Create secret</h3>
      <form method="post" action="/api/secrets">
        <label>
          Organization ID
          <input type="text" name="organizationId" required />
        </label>
        <label>
          Key
          <input type="text" name="key" required />
        </label>
        <label>
          Value
          <input type="text" name="value" required />
        </label>
        <label>
          Note
          <input type="text" name="note" />
        </label>
        <label>
          Project
          <select name="projectId">
            <option value="">— none —</option>
            {data?.projects?.map((p) => (
              <option value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <button type="submit">Create</button>
      </form>

      {data?.error && <p class="error">{data.error}</p>}

      <h3>Existing secrets</h3>
      {data?.secrets?.length
        ? (
          <ul>
            {data.secrets.map((s) => (
              <li>
                <code>{s.id}</code> — {s.key}
                {" "}
                <form
                  method="post"
                  action={`/api/secrets/${s.id}/delete?org=${encodeURIComponent(org)}`}
                  style="display:inline"
                >
                  <button type="submit">Delete</button>
                </form>
              </li>
            ))}
          </ul>
        )
        : <p>No secrets loaded.</p>}
    </section>
  );
});