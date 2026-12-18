import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let client: NeonQueryFunction<false, false> | null = null;

/** Tagged-template SQL client (values are sent as parameters, never spliced). */
export function sql() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("Missing DATABASE_URL. Add the Neon connection string to .env.local.");
    client = neon(url);
  }
  return client;
}

export function hasDatabase() {
  return Boolean(process.env.DATABASE_URL);
}
