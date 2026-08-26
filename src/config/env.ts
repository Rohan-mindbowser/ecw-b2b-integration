import 'dotenv/config';
import { z } from 'zod';

/**
 * Environment schema — the single source of truth for configuration.
 * Validated once at startup so the rest of the app can trust `env`
 * to be present and correctly typed (no `process.env.X!` scattered around).
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),

    ECW_BASE_URL: z.string().url(),
    ECW_AUTH_URL: z.string().url(),
    ECW_CLIENT_ID: z.string().min(1),

    /**
     * ECW backend-to-backend uses asymmetric client authentication: we sign a
     * JWT with our private key instead of sending a shared secret. Supply the
     * key inline (multi-line PEM in quotes) OR as a path to a .pem file.
     */
    ECW_PRIVATE_KEY: z.string().min(1).optional(),
    ECW_PRIVATE_KEY_PATH: z.string().min(1).optional(),

    /** Key id — required only when the registered JWKS holds more than one key. */
    ECW_KID: z.string().min(1).optional(),

    /** SMART Backend Services recommends RS384. */
    ECW_ASSERTION_ALG: z.enum(['RS384', 'RS256']).default('RS384'),

    /** Assertion lifetime; the spec caps this at 5 minutes. */
    ECW_ASSERTION_EXP_SECONDS: z.coerce.number().int().positive().max(300).default(300),

    ECW_GRANT_TYPE: z.string().min(1).default('client_credentials'),
    ECW_SCOPE: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.ECW_PRIVATE_KEY && !value.ECW_PRIVATE_KEY_PATH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ECW_PRIVATE_KEY'],
        message:
          'Set ECW_PRIVATE_KEY (inline PEM) or ECW_PRIVATE_KEY_PATH (path to a .pem file).',
      });
    }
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
