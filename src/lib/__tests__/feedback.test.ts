import { shouldShowFeedbackPrompt } from '../feedback';

describe('shouldShowFeedbackPrompt', () => {
  const base = { tripStatus: 'closed' as const, settled: true, feedbackPromptSeen: false, loaded: true };

  it('shows on a loaded, closed trip the user has not seen', () => {
    expect(shouldShowFeedbackPrompt(base)).toBe(true);
  });

  it('hides while queries are still loading', () => {
    expect(shouldShowFeedbackPrompt({ ...base, loaded: false })).toBe(false);
  });

  it('hides when the trip is still open', () => {
    expect(shouldShowFeedbackPrompt({ ...base, tripStatus: 'open', settled: false })).toBe(false);
  });

  it('hides when the user has already seen the prompt', () => {
    expect(shouldShowFeedbackPrompt({ ...base, feedbackPromptSeen: true })).toBe(false);
  });

  it('falls back to settled flag when status is undefined', () => {
    expect(shouldShowFeedbackPrompt({ ...base, tripStatus: undefined, settled: true })).toBe(true);
    expect(shouldShowFeedbackPrompt({ ...base, tripStatus: undefined, settled: false })).toBe(false);
  });

  it('treats undefined feedbackPromptSeen as not-yet-seen', () => {
    expect(shouldShowFeedbackPrompt({ ...base, feedbackPromptSeen: undefined })).toBe(true);
  });
});
