import { serve } from "@hono/node-server";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Db } from "./db.js";
import { createApp } from "./app.js";
import { createMailer } from "./mail.js";
import { paymentEnvFrom } from "./payments.js";

const port = Number(process.env.PORT ?? 4173);
const db = new Db(process.env.KREVTA_DB ?? "data/krevta.db");
const staticDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "dist-web",
);
const app = createApp({
  db,
  mailer: createMailer(),
  paymentEnv: paymentEnvFrom(),
  fetchFn: fetch,
  staticDir,
});
serve({ fetch: app.fetch, port }, (info) => {
  process.stdout.write(`Krevta ouvindo em http://localhost:${info.port}\n`);
});
