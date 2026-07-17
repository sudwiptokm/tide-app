const SUPPORT_EMAIL = 'sudwiptokmondal@gmail.com';

/**
 * Build a mailto: link to support, prefilled with triage context (app version +
 * platform) and a blank space for the user's message. Pure — see support.test.ts.
 */
export function buildSupportMailto(opts: { version?: string; platform: string }): string {
  const subject = encodeURIComponent('Tide — help');
  const body = encodeURIComponent(
    [`App version: ${opts.version ?? 'unknown'}`, `Platform: ${opts.platform}`, '', ''].join('\n'),
  );
  return `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
}
