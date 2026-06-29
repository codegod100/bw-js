import { App, staticFiles, trailingSlashes } from "fresh";
import { type State } from "./utils.ts";

export const app = new App<State>()
  .use(trailingSlashes("never"))
  .use(staticFiles())
  .fsRoutes();

if (import.meta.main) {
  await app.listen();
}