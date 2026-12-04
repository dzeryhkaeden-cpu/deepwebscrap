import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { MatrixRain } from './MatrixRain';

const context = {
  setTransform: vi.fn(),
  fillRect: vi.fn(),
  fillText: vi.fn(),
  fillStyle: '',
  font: '',
} as unknown as CanvasRenderingContext2D;

let getContext: MockInstance;

beforeEach(() => {
  getContext = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(context);
  vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(7);
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
});

afterEach(() => {
  delete document.documentElement.dataset.reducedMotion;
});

describe('MatrixRain', () => {
  it('rend un canvas décoratif et transparent aux événements', () => {
    const { container } = render(<MatrixRain opacity={0.4} />);

    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper).toHaveAttribute('aria-hidden', 'true');
    expect(wrapper.className).toContain('pointer-events-none');
    expect(wrapper).toHaveAttribute('data-animated');

    const canvas = container.querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(canvas).toHaveStyle({ opacity: '0.4' });
    expect(getContext).toHaveBeenCalledWith('2d');
    expect(window.requestAnimationFrame).toHaveBeenCalled();
  });

  it('ne dessine rien quand inactive', () => {
    const { container } = render(<MatrixRain active={false} />);

    expect(getContext).not.toHaveBeenCalled();
    expect(container.firstElementChild).not.toHaveAttribute('data-animated');
    expect(container.querySelector('canvas')).toHaveStyle({ opacity: '0' });
  });

  it('coupe l’animation si les animations sont réduites', () => {
    document.documentElement.dataset.reducedMotion = 'true';
    render(<MatrixRain />);

    expect(getContext).not.toHaveBeenCalled();
    expect(window.requestAnimationFrame).not.toHaveBeenCalled();
  });

  it('annule la boucle à l’unmount', () => {
    const { unmount } = render(<MatrixRain />);
    unmount();

    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(7);
  });

  it('démarre l’animation quand active passe à true', () => {
    const { rerender } = render(<MatrixRain active={false} />);
    expect(getContext).not.toHaveBeenCalled();

    rerender(<MatrixRain active />);
    expect(getContext).toHaveBeenCalledTimes(1);
    expect(window.requestAnimationFrame).toHaveBeenCalledTimes(1);
  });
});
