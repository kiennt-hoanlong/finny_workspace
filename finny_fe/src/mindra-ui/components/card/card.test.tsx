import { render, screen } from '@testing-library/react';

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from './card';

describe('Card', () => {
  it('renders the title, description, action and content of the Figma card', () => {
    render(
      <Card aria-label="Phiếu chi">
        <CardHeader>
          <CardTitle>Tiêu đề</CardTitle>
          <CardDescription>Mô tả ngắn</CardDescription>
          <CardAction>
            <button type="button">Sửa</button>
          </CardAction>
        </CardHeader>
        <CardContent>Nội dung thẻ</CardContent>
      </Card>,
    );
    const card = screen.getByLabelText('Phiếu chi');
    expect([
      card.textContent?.includes('Tiêu đề'),
      card.textContent?.includes('Mô tả ngắn'),
      card.textContent?.includes('Nội dung thẻ'),
      screen.getByRole('button', { name: 'Sửa' }).isConnected,
    ]).toEqual([true, true, true, true]);
  });
});
