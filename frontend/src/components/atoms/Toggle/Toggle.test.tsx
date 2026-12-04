import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Toggle } from './Toggle';

describe('Toggle', () => {
  it('expose un switch avec aria-checked et les libellés ON/OFF', () => {
    const { rerender } = render(<Toggle checked={false} label="Effets CRT" />);
    const toggle = screen.getByRole('switch', { name: 'Effets CRT' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveTextContent('OFF');

    rerender(<Toggle checked label="Effets CRT" />);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(toggle).toHaveTextContent('ON');
  });

  it('appelle onCheckedChange avec la valeur inverse au clic', async () => {
    const onCheckedChange = vi.fn();
    render(<Toggle checked={false} onCheckedChange={onCheckedChange} label="Proxy" />);
    await userEvent.click(screen.getByRole('switch'));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('fonctionne au clavier (Espace) en mode contrôlé', async () => {
    function Harness(): JSX.Element {
      const [checked, setChecked] = useState(false);
      return <Toggle checked={checked} onCheckedChange={setChecked} label="Grille" />;
    }
    render(<Harness />);
    const toggle = screen.getByRole('switch');
    await userEvent.tab();
    expect(toggle).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(toggle).toHaveAttribute('aria-checked', 'true');
  });

  it('ignore les interactions quand disabled', async () => {
    const onCheckedChange = vi.fn();
    render(<Toggle checked={false} disabled onCheckedChange={onCheckedChange} label="Verrouillé" />);
    const toggle = screen.getByRole('switch');
    await userEvent.click(toggle);
    expect(toggle).toBeDisabled();
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});
