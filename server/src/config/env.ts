import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../..');

dotenv.config({ path: path.join(rootDir, '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  MONGO_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/zerofront'),
  JWT_SECRET: z
    .string()
    .min(32)
    .default('zerofront_dev_jwt_secret_replace_in_production_32chars'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  CSRF_SECRET: z
    .string()
    .min(32)
    .default('zerofront_dev_csrf_secret_replace_in_production_32chars'),
  DOCKER_SOCKET_PATH: z.string().default('/var/run/docker.sock'),
  MAX_CONCURRENT_ROOMS: z.coerce.number().int().min(1).max(50).default(2),
  ROOM_DEFAULT_DURATION_MIN: z.coerce.number().int().min(5).max(180).default(20),
  ROOM_GRACE_TTL_MIN: z.coerce.number().int().min(1).max(60).default(5)
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(overrides?: Partial<Record<string, string>>): AppEnv {
  const merged = { ...process.env, ...overrides };
  const parsed = envSchema.safeParse(merged);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return parsed.data;
}

export const env: AppEnv = loadEnv();
export const ROOT_DIR = rootDir;
