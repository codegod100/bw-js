# gui

Fresh 2.x desktop app that wraps the Bitwarden Secret Manager SDK
(`@bitwarden/sdk-client` + `@bitwarden/sdk-wasm`) and ships as a desktop binary
via [`deno desktop`](https://docs.deno.com/runtime/desktop/).

## Layout

```
gui/
  deno.json            # imports + `desktop` config block
  main.ts              # Fresh App entry (server)
  dev.ts               # Fresh dev server / builder
  utils.ts             # `define` helper + State type
  server/
    sdk.ts             # Lazy wasm loader + per-session SDK handles
    session.ts         # Cookie-based session id helpers
  routes/
    _app.tsx           # HTML shell, nav, sign-out form
    index.tsx          # Login form
    projects.tsx       # List/create projects
    secrets.tsx        # List/create/delete secrets
    api/
      login.ts         # POST -> accessTokenLogin
      logout.ts        # POST -> drops session
      projects.ts      # POST create
      projects/[id].ts # POST delete
      secrets.ts       # POST create
      secrets/[id]/delete.ts  # POST delete
  static/
    styles.css
```

## Server-side SDK wiring

`server/sdk.ts` lazily imports `@bitwarden/sdk-wasm` (the wasm module exposes
`BitwardenClient` with a `run_command(js_input)` method), wraps it in the
`BitwardenClient` from `@bitwarden/sdk-client`, and stores one handle per
session id in an in-memory `Map`.

It implements exactly the surface shown in `client.ts`:

- `client.accessTokenLogin(accessToken)`
- `client.secrets().{get,create,list,update,delete}`
- `client.projects().{get,create,list,update,delete}`

Each HTTP request reads the `bw_session` cookie, looks up the handle, and calls
the matching method. The wasm instance is shared across requests in a session
and disposed when the user signs out.

## Run as a web app

```sh
deno task dev
# open http://localhost:8000
```

## Build as a desktop app

Requires Deno >= 2.9.

```sh
deno task build      # produces _fresh/ (detected by `deno desktop`)
deno task desktop    # compiles to ./bin/bw-secrets-gui on the current platform
```

Cross-compile from one machine:

```sh
deno task desktop --target macos
deno task desktop --target windows
deno task desktop --target linux
```

## Environment

Optional, read by `server/sdk.ts`:

- `API_URL` (default `https://api.bitwarden.com`)
- `IDENTITY_URL` (default `https://identity.bitwarden.com`)