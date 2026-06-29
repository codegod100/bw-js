import { page } from "fresh";
import { define } from "@/utils.ts";
import { getSession } from "@/server/sdk.ts";
import { getSessionId } from "@/server/session.ts";

interface Project {
  id: string;
  name: string;
  organizationId: string;
  creationDate?: string;
  revisionDate?: string;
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
    let projects: Project[] = [];
    let error: string | null = null;
    if (organizationId) {
      try {
        const res = await session.projects.list(organizationId);
        projects = (res.data ?? []) as Project[];
      } catch (e) {
        error = e instanceof Error ? e.message : String(e);
      }
    }
    return page({ organizationId, projects, error });
  },
});

export default define.page<typeof handler>(function ProjectsPage({ data }) {
  const org = data?.organizationId ?? "";
  return (
    <section>
      <h2>Projects</h2>
      <form method="get" action="/projects">
        <label>
          Organization ID
          <input type="text" name="org" value={org} required />
        </label>
        <button type="submit">Load</button>
      </form>

      <h3>Create project</h3>
      <form method="post" action="/api/projects">
        <label>
          Organization ID
          <input type="text" name="organizationId" required />
        </label>
        <label>
          Name
          <input type="text" name="name" required />
        </label>
        <button type="submit">Create</button>
      </form>

      {data?.error && <p class="error">{data.error}</p>}

      <h3>Existing projects</h3>
      {data?.projects?.length
        ? (
          <ul>
            {data.projects.map((p) => (
              <li>
                <code>{p.id}</code> — {p.name}
                {" "}
                <form
                  method="post"
                  action={`/api/projects/${p.id}?org=${encodeURIComponent(org)}`}
                  style="display:inline"
                >
                  <button type="submit">Delete</button>
                </form>
              </li>
            ))}
          </ul>
        )
        : <p>No projects loaded.</p>}
    </section>
  );
});