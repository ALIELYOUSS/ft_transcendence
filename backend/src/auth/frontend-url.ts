// Where the browser is sent back after Google sign-in.
// Docker sets FRONTEND_URL from PUBLIC_URL; the fallback is for `npm run start:dev`.
export function frontendUrl(): string {
  return (process.env.FRONTEND_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
}
