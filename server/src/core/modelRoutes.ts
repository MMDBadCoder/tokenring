import { z } from 'zod';
import { db } from '../db/database.js';

const name = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[^,\s]+$/);
export const routeSchema = z.object({
  name,
  enabled: z.boolean(),
  description: z.string().max(500).default(''),
  models: z.array(name).min(1).max(16),
  cooldown: z.number().int().min(1).max(86400),
  threshold: z.number().int().min(1).max(20),
});
type Route = z.infer<typeof routeSchema>;
export function routes(): Route[] {
  return (
    db().prepare('SELECT config FROM model_routes ORDER BY name').all() as { config: string }[]
  ).map((row) => JSON.parse(row.config));
}
export function saveRoute(route: Route) {
  const others = routes().filter((r) => r.name !== route.name);
  const names = new Set([...others.map((r) => r.name), route.name]);
  if (
    new Set(route.models).size !== route.models.length ||
    route.models.some((m) => names.has(m)) ||
    others.some((r) => r.models.includes(route.name))
  )
    return false;
  db()
    .prepare(
      'INSERT INTO model_routes VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET config=excluded.config',
    )
    .run(route.name, JSON.stringify(route));
  return true;
}

// One recovery request per provider and route in this server process.
const probing = new Set<string>();
export function acquire(route: Route, provider: string, model: string, now = Date.now()) {
  const args = [route.name, provider, model];
  const id = JSON.stringify(args);
  const where = 'WHERE alias=? AND provider=? AND model=?';
  const read = () =>
    db()
      .prepare('SELECT * FROM model_health ' + where)
      .get(...args) as { until_ms: number; failures: number } | undefined;
  const until = read()?.until_ms ?? 0;
  if (until > now || probing.has(id)) return null;
  if (until) probing.add(id);
  return (success?: boolean) => {
    if (until) probing.delete(id);
    if (success === undefined || (read()?.until_ms ?? 0) !== until) return;
    if (success) {
      db()
        .prepare('DELETE FROM model_health ' + where)
        .run(...args);
    } else {
      const count = (read()?.failures ?? 0) + 1;
      db()
        .prepare(
          'INSERT OR REPLACE INTO model_health SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM model_routes WHERE name=?)',
        )
        .run(
          ...args,
          count,
          count >= route.threshold ? Date.now() + route.cooldown * 1000 : 0,
          route.name,
        );
    }
  };
}
