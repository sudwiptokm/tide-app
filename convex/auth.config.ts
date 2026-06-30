/**
 * Convex ↔ Clerk auth. The issuer domain comes from the Clerk JWT template
 * named "convex". Set it as a Convex env var:
 *   npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-app>.clerk.accounts.dev
 * (Clerk Dashboard → JWT Templates → New → Convex → copy the Issuer URL.)
 */
export default {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN,
      applicationID: 'convex',
    },
  ],
};
