import 'dotenv/config';
import { z } from 'zod';

/**
 * Environment schema — the single source of truth for configuration.
 * Validated once at startup so the rest of the app can trust `env`
 * to be present and correctly typed (no `process.env.X!` scattered around).
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),

  ECW_BASE_URL: z.string().url(),
  ECW_AUTH_URL: z.string().url(),
  ECW_CLIENT_ID: z.string().min(1),
  ECW_CLIENT_SECRET: z.string().min(1),

  ECW_GRANT_TYPE: z.string().min(1).default('client_credentials'),
  ECW_SCOPE: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Fail fast: a misconfigured deployment should never boot.
  console.error('❌ Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`   • ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

/** Typed, validated, immutable configuration. */
export const env = Object.freeze(parsed.data);

export type Env = z.infer<typeof envSchema>;
