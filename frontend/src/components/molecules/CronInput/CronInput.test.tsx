import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CronInput } from './CronInput';

describe('CronInput', () => {
  it('affiche la traduction lisible et les 3 prochaines exécutions', () => {
    render(<CronInput defaultValue="0 */6 * * *" />);
    expect(screen.getByTestId('cron-description')).toHaveTextContent(/6 heures/i);
    const runs = screen.getAllByRole('listitem');
    expect(runs).toHaveLength(3);
  });

  it('signale une expression invalide et remonte isValid=false', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<CronInput onChange={onChange} />);

    const minute = screen.getByRole('textbox', { name: 'Minute' });
    await user.clear(minute);
    await user.type(minute, '99');

    expect(screen.getByRole('alert')).toHaveTextContent(/invalide/i);
    expect(screen.queryByTestId('cron-description')).toBeNull();
    expect(onChange).toHaveBeenLastCalledWith(expect.stringContaining('99'), false);
    expect(screen.getByRole('textbox', { name: 'Minute' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('applique un preset et notifie l’expression complète', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<CronInput onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Lundi 08:00' }));

    expect(onChange).toHaveBeenCalledWith('0 8 * * 1', true);
    expect(screen.getByTestId('cron-expression')).toHaveTextContent('0 8 * * 1');
    expect(screen.getByTestId('cron-description')).toHaveTextContent(/lundi/i);
  });

  it('affiche les cinq champs avec leurs libellés accessibles', () => {
    render(<CronInput />);
    ['Minute', 'Heure', 'Jour du mois', 'Mois', 'Jour de la semaine'].forEach((label) => {
      expect(screen.getByRole('textbox', { name: label })).toBeInTheDocument();
    });
  });

  it('reste cohérent en mode contrôlé', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CronInput value="0 3 * * *" />);
    const hour = screen.getByRole('textbox', { name: 'Heure' });
    expect(hour).toHaveValue('3');

    await user.clear(hour);
    await user.type(hour, '5');
    // Sans parent qui met à jour `value`, l'affichage reste contrôlé.
    expect(hour).toHaveValue('3');

    rerender(<CronInput value="0 5 * * *" />);
    expect(screen.getByRole('textbox', { name: 'Heure' })).toHaveValue('5');
  });
});
