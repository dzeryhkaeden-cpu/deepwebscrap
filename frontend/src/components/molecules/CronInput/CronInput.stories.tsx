import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, within } from '@storybook/test';
import { CronInput } from './CronInput';

const meta = {
  title: 'Molecules/CronInput',
  component: CronInput,
  tags: ['autodocs'],
  args: {
    defaultValue: '0 3 * * *',
    disabled: false,
  },
  argTypes: {
    value: { control: 'text' },
    disabled: { control: 'boolean' },
    onChange: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="w-[520px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CronInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Default: Story = {};

export const EverySixHours: Story = { args: { defaultValue: '0 */6 * * *' } };

export const Invalid: Story = { args: { defaultValue: '0 99 * * *' } };

export const Disabled: Story = { args: { disabled: true } };

export const Controlled: Story = {
  render: (args) => {
    function Example(): JSX.Element {
      const [expression, setExpression] = useState('0 */6 * * *');
      return (
        <div className="flex flex-col gap-3">
          <CronInput
            {...args}
            value={expression}
            onChange={(next, isValid) => {
              setExpression(next);
              console.info('cron', next, isValid);
            }}
          />
          <p className="font-mono text-2xs text-mute">valeur : {expression}</p>
        </div>
      );
    }
    return <Example />;
  },
};

export const PresetPlay: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Toutes les 6 h' }));
    await expect(canvas.getByTestId('cron-expression')).toHaveTextContent('0 */6 * * *');
    await expect(canvas.getByTestId('cron-description')).toHaveTextContent(/6 heures/i);
  },
};

export const TypingPlay: Story = {
  args: { defaultValue: '0 * * * *' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const minute = canvas.getByRole('textbox', { name: 'Minute' });
    await userEvent.clear(minute);
    await userEvent.type(minute, '30');
    await expect(canvas.getByTestId('cron-expression')).toHaveTextContent('30 * * * *');
    await expect(canvas.queryByRole('alert')).toBeNull();
  },
};
