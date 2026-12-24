import type { Preview } from '@storybook/react';
import '../src/app/globals.css';

const preview: Preview = {
  // Storybook 11 은 globalTypes 의 defaultValue 를 읽지 않는다 — 처음 값은 initialGlobals 에 둔다.
  initialGlobals: { skin: 'default' },
  globalTypes: {
    skin: {
      description: '스킨 테마',
      toolbar: {
        title: 'Skin',
        icon: 'paintbrush',
        items: [
          { value: 'default', title: '라이트' },
          { value: 'dark', title: '다크' },
        ],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (Story, context) => {
      const skin = (context.globals.skin as string) ?? 'default';
      return (
        <div data-skin={skin} className="bg-bg p-8 text-text min-h-screen">
          <Story />
        </div>
      );
    },
  ],
  parameters: {
    layout: 'centered',
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
};

export default preview;
