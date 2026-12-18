// Server-only configuration. Throws a clear error when something is missing,
// instead of failing later with a confusing OAuth error.

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing environment variable ${name}. Copy .env.example to .env.local and fill it in.`,
    );
  }
  return value;
}

export const env = {
  get clientId() {
    return required("HEVY_CLIENT_ID");
  },
  get clientSecret() {
    return required("HEVY_CLIENT_SECRET");
  },
  get redirectUri() {
    return required("HEVY_REDIRECT_URI");
  },
  get sessionSecret() {
    return required("SESSION_SECRET");
  },
};

export function isConfigured(): boolean {
  return Boolean(
    process.env.HEVY_CLIENT_ID &&
      process.env.HEVY_CLIENT_SECRET &&
      process.env.HEVY_REDIRECT_URI &&
      process.env.SESSION_SECRET &&
      process.env.DATABASE_URL,
  );
}
