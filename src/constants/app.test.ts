import { CLOUD_DATA_TEXT } from './app';

// D-125: the Firestore database is in nam5; me-central1 (Doha) was recorded in error.
describe('CLOUD_DATA_TEXT', () => {
  it('names the actual Firestore location', () => {
    expect(CLOUD_DATA_TEXT).toContain(
      'Cloud Firestore, in the nam5 multi-region (United States — Central).',
    );
  });

  it.each(['me-central1', 'Doha', 'Qatar'])('does not name %s', (wrong) => {
    expect(CLOUD_DATA_TEXT).not.toContain(wrong);
  });
});
