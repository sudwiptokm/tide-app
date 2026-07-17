export type ExpoPushMessage = { to: string; title: string; body: string; sound: 'default' };

/** One Expo push message per token, all sharing the same title/body. */
export function buildExpoPushMessages(tokens: string[], title: string, body: string): ExpoPushMessage[] {
  return tokens.map((to) => ({ to, title, body, sound: 'default' }));
}
