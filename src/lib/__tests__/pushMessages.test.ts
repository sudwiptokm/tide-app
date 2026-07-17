import { buildExpoPushMessages } from '../../../convex/lib/pushMessages';

describe('buildExpoPushMessages', () => {
  it('builds one message per token with title, body, and default sound', () => {
    const msgs = buildExpoPushMessages(['ExponentPushToken[a]', 'ExponentPushToken[b]'], 'Trip', 'Sam added £40 · Dinner');
    expect(msgs).toEqual([
      { to: 'ExponentPushToken[a]', title: 'Trip', body: 'Sam added £40 · Dinner', sound: 'default' },
      { to: 'ExponentPushToken[b]', title: 'Trip', body: 'Sam added £40 · Dinner', sound: 'default' },
    ]);
  });

  it('returns an empty array for no tokens', () => {
    expect(buildExpoPushMessages([], 'Trip', 'body')).toEqual([]);
  });
});
