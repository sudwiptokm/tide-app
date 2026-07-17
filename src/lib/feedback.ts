/**
 * Decide whether the one-time post-close-out feedback prompt should show.
 * Mirrors the codebase's closed-trip idiom: status wins, settled is the fallback.
 */
export function shouldShowFeedbackPrompt(args: {
  tripStatus?: 'open' | 'closed';
  settled?: boolean;
  feedbackPromptSeen?: boolean;
  loaded: boolean;
}): boolean {
  if (!args.loaded) return false;
  const status = args.tripStatus ?? (args.settled ? 'closed' : 'open');
  if (status !== 'closed') return false;
  if (args.feedbackPromptSeen === true) return false;
  return true;
}
