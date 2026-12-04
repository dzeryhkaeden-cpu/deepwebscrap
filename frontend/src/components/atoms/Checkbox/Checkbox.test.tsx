import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from './Checkbox';

describe('Checkbox', () => {
  it('expose une case accessible nommée par son label', () => {
    render(<Checkbox label="Respecter robots.txt" />);
    expect(screen.getByRole('checkbox', { name: 'Respecter robots.txt' })).not.toBeChecked();
  });

  it('bascule au clic sur le label', async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Sitemap" onChange={onChange} />);
    await userEvent.click(screen.getByText('Sitemap'));
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('bascule avec la barre d’espace au clavier', async () => {
    render(<Checkbox label="Pagination" />);
    await userEvent.tab();
    expect(screen.getByRole('checkbox')).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('reflète l’état indeterminate en aria-checked="mixed"', () => {
    render(<Checkbox label="Partiel" indeterminate />);
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).toHaveAttribute('aria-checked', 'mixed');
    expect((checkbox as HTMLInputElement).indeterminate).toBe(true);
  });

  it('ne change pas quand disabled', async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Verrouillé" disabled onChange={onChange} />);
    await userEvent.click(screen.getByText('Verrouillé'));
    expect(screen.getByRole('checkbox')).toBeDisabled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('transmet la ref à l’input natif', () => {
    const ref = createRef<HTMLInputElement>();
    render(<Checkbox ref={ref} label="Ref" />);
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
  });
});
