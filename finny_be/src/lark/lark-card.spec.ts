import { composeNoticeCard } from './lark-card';

describe('the card of a notice', () => {
  const card = {
    tag: { text: 'Việc cần xử lý', color: 'orange' as const },
    title: 'Finny: nhớ đổi mã bên MISA',
    body: 'Nhớ đổi mã này bên MISA: <b>DT00126</b> [thành](https://x.test) DT00200',
  };

  it('carries the group as a coloured tag beside the title, and everything as plain text', () => {
    expect(composeNoticeCard({ ...card, button: null })).toEqual({
      config: { wide_screen_mode: true },
      header: {
        title: { tag: 'plain_text', content: card.title },
        text_tag_list: [
          {
            tag: 'text_tag',
            text: { tag: 'plain_text', content: 'Việc cần xử lý' },
            color: 'orange',
          },
        ],
      },
      elements: [{ tag: 'div', text: { tag: 'plain_text', content: card.body } }],
    });
  });

  it('has a button with an address for a computer and one for a phone when there is something to open', () => {
    const { elements } = composeNoticeCard({
      ...card,
      button: {
        text: 'Mở trong Finny',
        url: 'https://finny.test/lark/open/n1',
        desktopUrl: 'https://finny.test/lark/open/n1',
        phoneUrl:
          'https://applink.larksuite.com/client/web_app/open?appId=cli_1&path=%2Flark%2Fopen%2Fn1',
      },
    }) as { elements: unknown[] };

    expect(elements[1]).toEqual({
      tag: 'action',
      actions: [
        {
          tag: 'button',
          type: 'primary',
          text: { tag: 'plain_text', content: 'Mở trong Finny' },
          multi_url: {
            url: 'https://finny.test/lark/open/n1',
            pc_url: 'https://finny.test/lark/open/n1',
            ios_url:
              'https://applink.larksuite.com/client/web_app/open?appId=cli_1&path=%2Flark%2Fopen%2Fn1',
            android_url:
              'https://applink.larksuite.com/client/web_app/open?appId=cli_1&path=%2Flark%2Fopen%2Fn1',
          },
        },
      ],
    });
  });
});
