import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/atoms';
import { DropdownMenu, type DropdownMenuGroup } from './DropdownMenu';

const groups: DropdownMenuGroup[] = [
  {
    id: 'run',
    label: 'Exécution',
    entries: [
      { id: 'start', label: 'Démarrer', shortcut: ['Enter'] },
      { id: 'stop', label: 'Arrêter', disabled: true },
      { type: 'separator', id: 'sep' },
      { id: 'delete', label: 'Supprimer', danger: true },
    ],
  },
];

function setup(onSelect = vi.fn()) {
  const user = userEvent.setup();
  render(
    <DropdownMenu
      trigger={<Button variant="secondary">Actions</Button>}
      groups={groups}
      onSelect={onSelect}
    />,
  );
  return { user, onSelect };
}

describe('DropdownMenu', () => {
  it('s’ouvre au clavier et expose les items', async () => {
    const { user } = setup();
    await user.tab();
    await user.keyboard('{Enter}');

    // Radix nomme le menu par son déclencheur.
    expect(screen.getByRole('menu', { name: 'Actions' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Démarrer/ })).toBeInTheDocument();
  });

  it('sélectionne un item et ferme le menu', async () => {
    const { user, onSelect } = setup();
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.click(screen.getByRole('menuitem', { name: /Démarrer/ }));

    expect(onSelect).toHaveBeenCalledWith('start');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('empêche la sélection d’un item désactivé', async () => {
    const { user, onSelect } = setup();
    await user.click(screen.getByRole('button', { name: 'Actions' }));

    const disabled = screen.getByRole('menuitem', { name: /Arrêter/ });
    expect(disabled).toHaveAttribute('aria-disabled', 'true');
    await user.click(disabled);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('rend les séparateurs et les raccourcis', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('separator')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Démarrer/ })).toHaveTextContent('Enter');
  });

  it('applique le style danger et navigue avec les flèches', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Actions' }));

    const danger = screen.getByRole('menuitem', { name: /Supprimer/ });
    expect(danger).toHaveClass('text-danger');

    // Radix déplace la surbrillance (data-highlighted), pas le focus DOM.
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(danger).toHaveAttribute('data-highlighted');
  });
});
