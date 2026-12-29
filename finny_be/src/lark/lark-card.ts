/** The colours Lark offers for a tag; FIN-04 uses four of them, one for each group of notices. */
export type TLarkTagColor = 'red' | 'purple' | 'orange' | 'blue';

/** Where a button leads: Lark opens the address of the device the person is on. */
export interface ILarkCardButton {
  text: string;
  /** Any device the three below do not cover. */
  url: string;
  desktopUrl: string;
  phoneUrl: string;
}

export interface ILarkNoticeCard {
  tag: { text: string; color: TLarkTagColor };
  title: string;
  body: string;
  button: ILarkCardButton | null;
}

const plain = (content: string): { tag: 'plain_text'; content: string } => ({
  tag: 'plain_text',
  content,
});

/**
 * A notice as a card of Lark: a coloured tag beside the title, the text, and a button when there
 * is something to open. Every piece is plain text, so what a person typed is shown as typed and
 * never runs as formatting or as a link.
 */
export const composeNoticeCard = ({
  tag,
  title,
  body,
  button,
}: ILarkNoticeCard): Record<string, unknown> => ({
  config: { wide_screen_mode: true },
  header: {
    title: plain(title),
    text_tag_list: [{ tag: 'text_tag', text: plain(tag.text), color: tag.color }],
  },
  elements: [
    { tag: 'div', text: plain(body) },
    ...(button === null
      ? []
      : [
          {
            tag: 'action',
            actions: [
              {
                tag: 'button',
                type: 'primary',
                text: plain(button.text),
                multi_url: {
                  url: button.url,
                  pc_url: button.desktopUrl,
                  ios_url: button.phoneUrl,
                  android_url: button.phoneUrl,
                },
              },
            ],
          },
        ]),
  ],
});
