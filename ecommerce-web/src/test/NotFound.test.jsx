import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import NotFound from '../page/NotFound/NotFound';

describe('NotFound page', () => {
  it('explains the problem and links back to the store', () => {
    render(<BrowserRouter><NotFound /></BrowserRouter>);

    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByText(/can't find that page/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to home/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /Browse products/i })).toHaveAttribute('href', '/category/all');
    expect(document.title).toBe('Page not found | Velora');
  });
});
