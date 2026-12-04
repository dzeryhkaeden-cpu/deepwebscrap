import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchBar } from './SearchBar';

describe('SearchBar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('déclenche onSearch une seule fois après le debounce', () => {
    const onSearch = vi.fn();
    render(<SearchBar onSearch={onSearch} />);

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'cible' } });
    expect(onSearch).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(onSearch).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith('cible');
  });

  it('vide le champ avec Échap et relance immédiatement', () => {
    const onSearch = vi.fn();
    render(<SearchBar defaultValue="nv-01" onSearch={onSearch} />);

    const input = screen.getByRole('searchbox');
    fireEvent.keyDown(input, { key: 'Escape' });

    expect(input).toHaveValue('');
    expect(onSearch).toHaveBeenCalledWith('');
  });

  it('efface via le bouton dédié', () => {
    const onValueChange = vi.fn();
    const onSearch = vi.fn();
    render(<SearchBar defaultValue="proxy" onValueChange={onValueChange} onSearch={onSearch} />);

    fireEvent.click(screen.getByRole('button', { name: 'Effacer la recherche' }));

    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(onValueChange).toHaveBeenCalledWith('');
    expect(onSearch).toHaveBeenCalledWith('');
  });

  it('force la recherche immédiate avec Entrée', () => {
    const onSearch = vi.fn();
    render(<SearchBar defaultValue="jobs" onSearch={onSearch} debounceMs={1000} />);

    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Enter' });
    expect(onSearch).toHaveBeenCalledWith('jobs');
  });

  it('prend le focus avec le raccourci global "/"', () => {
    render(<SearchBar />);

    fireEvent.keyDown(document, { key: '/' });
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('affiche le spinner et le raccourci selon l’état', () => {
    const { rerender } = render(<SearchBar />);
    expect(screen.getByText('/')).toBeInTheDocument();

    rerender(<SearchBar loading />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});
