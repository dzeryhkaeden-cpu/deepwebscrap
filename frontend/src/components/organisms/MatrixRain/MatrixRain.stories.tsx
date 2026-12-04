import type { Meta, StoryObj } from '@storybook/react';
import { MatrixRain } from './MatrixRain';

const meta = {
  title: 'Organisms/MatrixRain',
  component: MatrixRain,
  tags: ['autodocs'],
  args: { active: true, density: 0.8, fontSize: 14, speed: 55, opacity: 0.3 },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="h-72 w-[640px] bg-bg">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MatrixRain>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Actif: Story = {};

export const Dense: Story = { args: { density: 1.6, fontSize: 12, speed: 40 } };

export const Discret: Story = { args: { density: 0.4, opacity: 0.12, speed: 90 } };

export const Inactif: Story = { args: { active: false } };

export const PleinEcran: Story = {
  decorators: [
    (Story) => (
      <div className="absolute inset-0 bg-bg">
        <Story />
      </div>
    ),
  ],
};
