import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';

describe('Badge', () => {
  it('rend son contenu texte', () => {
    render(<Badge>running</Badge>);
    expect(screen.getByText('running')).toBeInTheDocument();
  });

  it('applique la couleur du variant', () => {
    render(<Badge variant="danger">failed</Badge>);
    expect(screen.getByText('failed')).toHaveClass('text-danger');
  });

  it('ajoute un point décoratif non annoncé', () => {
    const { container } = render(
      <Badge variant="success" dot>
        online
      </Badge>,
    );
    const dot = container.querySelector('[aria-hidden="true"]');
    expect(dot).not.toBeNull();
    expect(dot).toHaveClass('bg-matrix');
  });

  it('retire le fond en mode outline', () => {
    render(<Badge outline>idle</Badge>);
    expect(screen.getByText('idle')).toHaveClass('bg-transparent');
  });

  it('fusionne la classe externe', () => {
    render(<Badge className="ml-2">tag</Badge>);
    expect(screen.getByText('tag')).toHaveClass('ml-2');
  });
});
