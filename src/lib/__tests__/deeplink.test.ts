import { mapInvitePath, extractInviteCode } from '../deeplink';

describe('mapInvitePath', () => {
  it('maps a leading-slash invite path', () => {
    expect(mapInvitePath('/j/ABC123')).toBe('/trip/join?code=ABC123');
  });

  it('maps a host-form invite path (custom scheme)', () => {
    expect(mapInvitePath('j/ABC123')).toBe('/trip/join?code=ABC123');
  });

  it('maps a full https invite URL', () => {
    expect(mapInvitePath('https://tide.app/j/ABC123')).toBe('/trip/join?code=ABC123');
  });

  it('preserves case (join screen uppercases later)', () => {
    expect(mapInvitePath('j/abc')).toBe('/trip/join?code=abc');
  });

  it('ignores a query string after the code', () => {
    expect(mapInvitePath('/j/ABC123?ref=x')).toBe('/trip/join?code=ABC123');
  });

  it('returns null for non-invite paths', () => {
    expect(mapInvitePath('/trip/join')).toBeNull();
    expect(mapInvitePath('/(tabs)')).toBeNull();
    expect(mapInvitePath('/trip/abc/settle')).toBeNull();
  });

  it('returns null when the code is empty', () => {
    expect(mapInvitePath('j/')).toBeNull();
    expect(mapInvitePath('/j/')).toBeNull();
  });

  it('does not match a bare "j" inside another path segment', () => {
    // Only a standalone `j/` segment is an invite; `j` mid-word must not match.
    expect(mapInvitePath('/trip/jane/settle')).toBeNull();
    expect(mapInvitePath('/user/jobs/overview')).toBeNull();
    expect(mapInvitePath('/projects/java/metrics')).toBeNull();
  });
});

describe('extractInviteCode', () => {
  it('returns a bare code unchanged', () => {
    expect(extractInviteCode('LISBON')).toBe('LISBON');
  });

  it('extracts the code from an https invite link', () => {
    expect(extractInviteCode('https://tide.app/j/ABC123')).toBe('ABC123');
  });

  it('extracts the code from a custom-scheme link', () => {
    expect(extractInviteCode('tideapp://j/abc')).toBe('abc');
  });

  it('extracts from a link embedded in a longer message', () => {
    expect(extractInviteCode('Join my trip: https://tide.app/j/XY7Q9Z now')).toBe('XY7Q9Z');
  });

  it('trims surrounding whitespace on a bare code', () => {
    expect(extractInviteCode('  LISBON  ')).toBe('LISBON');
  });

  it('returns null for a non-code sentence', () => {
    expect(extractInviteCode('hello world')).toBeNull();
  });

  it('returns null for a too-short bare token', () => {
    expect(extractInviteCode('abc')).toBeNull();
  });

  it('returns null for empty text', () => {
    expect(extractInviteCode('')).toBeNull();
  });
});
