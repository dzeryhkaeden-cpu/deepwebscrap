import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Kbd } from './Kbd';

describe('Kbd', () => {
  it('rend chaque touche dans un élément kbd', () => {
    const { container } = render(<Kbd keys={['Ctrl', 'K']} />);
    const keys = container.querySelectorAll('kbd');
    expect(keys).toHaveLength(2);
    expect(Array.from(keys).map((key) => key.textContent)).toEqual(['Ctrl', 'K']);
  });

  it('affiche un séparateur + décoratif entre les touches', () => {
    const { container } = render(<Kbd keys={['Ctrl', 'Shift', 'P']} />);
    const separators = container.querySelectorAll('[aria-hidden="true"]');
    expect(separators).toHaveLength(2);
    separators.forEach((separator) => expect(separator).toHaveTextContent('+'));
  });

  it('accepte un enfant unique sans tableau de touches', () => {
    render(<Kbd>Esc</Kbd>);
    expect(screen.getByText('Esc').tagName).toBe('KBD');
  });

  it('ignore les touches vides et applique la taille', () => {
    const { container } = render(<Kbd keys={[' ', 'Ctrl']} size="sm" />);
    expect(container.querySelectorAll('kbd')).toHaveLength(1);
    expect(container.querySelector('kbd')).toHaveClass('h-4');
  });
});
