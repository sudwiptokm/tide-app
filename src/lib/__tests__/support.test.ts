import { buildSupportMailto } from '../support';

// URLSearchParams (global in the Node/jest env) decodes %20, %E2%80%94, etc.
const params = (url: string) => new URLSearchParams(url.split('?')[1]);

describe('buildSupportMailto', () => {
  it('targets the support address', () => {
    expect(buildSupportMailto({ version: '1.0.0', platform: 'ios' })).toMatch(
      /^mailto:sudwiptokmondal@gmail\.com\?/,
    );
  });

  it('sets an encoded subject', () => {
    const url = buildSupportMailto({ version: '1.0.0', platform: 'ios' });
    expect(params(url).get('subject')).toBe('Tide — help');
  });

  it('includes version and platform in the body', () => {
    const url = buildSupportMailto({ version: '1.2.3', platform: 'android' });
    const body = params(url).get('body') ?? '';
    expect(body).toContain('App version: 1.2.3');
    expect(body).toContain('Platform: android');
  });

  it('falls back to "unknown" version and never emits the literal undefined', () => {
    const url = buildSupportMailto({ platform: 'ios' });
    expect(url).not.toContain('undefined');
    expect(params(url).get('body') ?? '').toContain('App version: unknown');
  });
});
