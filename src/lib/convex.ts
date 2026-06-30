import { ConvexReactClient } from 'convex/react';

const url = process.env.EXPO_PUBLIC_CONVEX_URL;

if (!url) {
  // Set by `npx convex dev` in .env.local
  console.warn('EXPO_PUBLIC_CONVEX_URL is not set — run `npx convex dev`.');
}

export const convex = new ConvexReactClient(url ?? '', {
  unsavedChangesWarning: false,
});
