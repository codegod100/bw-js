import { define } from "@/utils.ts";

export default define.page(({ Component }) => {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Bitwarden Secrets</title>
        <link rel="stylesheet" href="/styles.css" />
      </head>
      <body>
        <header>
          <h1>
            <a href="/">Bitwarden Secrets</a>
          </h1>
          <nav>
            <a href="/projects">Projects</a>
            <a href="/secrets">Secrets</a>
            <form method="post" action="/api/logout" style="display:inline">
              <button type="submit" style="background:transparent;color:inherit;padding:0;text-decoration:underline">
                Sign out
              </button>
            </form>
          </nav>
        </header>
        <main>
          <Component />
        </main>
      </body>
    </html>
  );
});