import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Footer } from './Footer';

describe('Footer', () => {
  it('002-R9: renders © year and domain', () => {
    render(<Footer hostname="mikeosoft.ai" year={2026} />);
    expect(screen.getByText('© 2026 mikeosoft.ai')).toBeInTheDocument();
  });
});
