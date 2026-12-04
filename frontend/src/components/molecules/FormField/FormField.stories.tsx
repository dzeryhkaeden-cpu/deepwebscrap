import { useForm, Controller } from 'react-hook-form';
import type { Meta, StoryObj } from '@storybook/react';
import { Button, Checkbox, Input, Toggle } from '@/components/atoms';
import { FormField } from './FormField';

const meta = {
  title: 'Molecules/FormField',
  component: FormField,
  tags: ['autodocs'],
  args: {
    label: 'URL de la cible',
    children: <Input prompt placeholder="https://example.com" />,
    description: 'Adresse de départ du crawl (http ou https).',
    required: true,
    disabled: false,
  },
  argTypes: {
    error: { control: 'text' },
    description: { control: 'text' },
    required: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
  decorators: [
    (Story) => (
      <div className="w-[420px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FormField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <FormField {...args}>
      <Input prompt placeholder="https://example.com" />
    </FormField>
  ),
};

export const Default: Story = {
  render: (args) => (
    <FormField {...args} required={false} description={undefined}>
      <Input placeholder="https://example.com" />
    </FormField>
  ),
};

export const WithDescription: Story = {
  render: (args) => (
    <FormField {...args}>
      <Input prompt placeholder="https://example.com" />
    </FormField>
  ),
};

export const WithError: Story = {
  render: (args) => (
    <FormField {...args} error="URL invalide : le schéma http(s) est requis.">
      <Input error prompt defaultValue="example" />
    </FormField>
  ),
};

export const Disabled: Story = {
  render: (args) => (
    <FormField {...args} disabled>
      <Input disabled defaultValue="https://example.com" />
    </FormField>
  ),
};

export const WithCheckbox: Story = {
  args: { label: 'Respecter robots.txt', description: 'Recommandé sur les sites publics.' },
  render: (args) => (
    <FormField {...args}>
      <Checkbox label="Activer la vérification" />
    </FormField>
  ),
};

export const WithToggle: Story = {
  args: { label: 'Rendu JavaScript', description: 'Nécessaire pour les cibles dynamiques.' },
  render: (args) => (
    <FormField {...args}>
      <Toggle checked label="Chromium" onCheckedChange={() => undefined} />
    </FormField>
  ),
};

export const ReactHookForm: Story = {
  render: () => {
    function Example(): JSX.Element {
      const { control, handleSubmit, formState } = useForm<{ url: string }>({
        defaultValues: { url: '' },
      });
      return (
        <form
          className="flex flex-col gap-4"
          onSubmit={handleSubmit((values) => {
            // Démonstration : aucune API appelée ici.
            console.info('submit', values);
          })}
        >
          <Controller
            name="url"
            control={control}
            rules={{
              required: 'URL obligatoire',
              pattern: { value: /^https?:\/\//, message: 'Le schéma http(s) est requis' },
            }}
            render={({ field, fieldState }) => (
              <FormField
                label="URL de la cible"
                required
                error={fieldState.error?.message}
                description="Soumettre déclenche la validation Zod/RHF côté story."
              >
                <Input
                  {...field}
                  error={Boolean(fieldState.error)}
                  prompt
                  placeholder="https://example.com"
                />
              </FormField>
            )}
          />
          <Button type="submit">Valider</Button>
          {formState.isSubmitSuccessful ? (
            <p className="text-2xs text-matrix">Formulaire valide.</p>
          ) : null}
        </form>
      );
    }
    return <Example />;
  },
};
