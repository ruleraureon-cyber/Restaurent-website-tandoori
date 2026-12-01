import { pool } from "../src/lib/db";
import { reindexAll } from "../src/lib/search/meili";
reindexAll().then((n) => console.log(n ? `indexed ${n} products` : "MEILI_HOST not set; PostgreSQL search needs no index")).then(() => pool().end())
  .catch((e) => { console.error(e.message); process.exit(1); });
