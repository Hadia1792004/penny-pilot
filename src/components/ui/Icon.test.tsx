import { isHiddenFromAccessibility, render, screen } from '@testing-library/react-native';

import { Icon } from './Icon';

describe('Icon', () => {
  it('is hidden from TalkBack when it has no label (decorative)', async () => {
    await render(<Icon name="home-outline" size={24} color="#000000" />);

    const glyph = screen.getByText(/.+/, { includeHiddenElements: true });
    expect(isHiddenFromAccessibility(glyph)).toBe(true);
  });

  it('is announced by its label when one is given', async () => {
    await render(<Icon name="home-outline" size={24} color="#000000" accessibilityLabel="Home" />);

    expect(isHiddenFromAccessibility(screen.getByLabelText('Home'))).toBe(false);
  });
});
