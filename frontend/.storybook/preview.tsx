import type { Decorator, Preview } from '@storybook/react';
import { useEffect } from 'react';
import '../src/styles/tokens.css';
import '../src/styles/globals.css';

type EffectsGlobals = {
  scanlines?: 'on' | 'off';
  vignette?: 'on' | 'off';
  motion?: 'full' | 'reduced';
};

const withCanvas: Decorator = (Story, context) => {
  const { scanlines = 'on', vignette = 'on', motion = 'full' } =
    (context.globals ?? {}) as EffectsGlobals;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.scanlines = scanlines;
    root.dataset.vignette = vignette;
    root.dataset.reducedMotion = motion === 'reduced' ? 'true' : 'false';
  }, [scanlines, vignette, motion]);

  return (
    <div className="min-h-[160px] w-full bg-bg p-8 font-mono text-ink">
      <Story />
    </div>
  );
};

const preview: Preview = {
  decorators: [withCanvas],
  parameters: {
    layout: 'fullscreen',
    backgrounds: {
      default: 'terminal',
      values: [{ name: 'terminal', value: 'var(--dws-bg)' }],
    },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      test: 'todo',
    },
  },
  globalTypes: {
    scanlines: {
      description: 'Overlay scanlines',
      defaultValue: 'on',
      toolbar: {
        title: 'Scanlines',
        icon: 'menu',
        items: [
          { value: 'on', title: 'On' },
          { value: 'off', title: 'Off' },
        ],
        dynamicTitle: true,
      },
    },
    vignette: {
      description: 'Vignette CRT',
      defaultValue: 'on',
      toolbar: {
        title: 'Vignette',
        icon: 'circle',
        items: [
          { value: 'on', title: 'On' },
          { value: 'off', title: 'Off' },
        ],
        dynamicTitle: true,
      },
    },
    motion: {
      description: 'Animations',
      defaultValue: 'full',
      toolbar: {
        title: 'Motion',
        icon: 'pointer',
        items: [
          { value: 'full', title: 'Full' },
          { value: 'reduced', title: 'Reduced' },
        ],
        dynamicTitle: true,
      },
    },
  },
};

export default preview;
