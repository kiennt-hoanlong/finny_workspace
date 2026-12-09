import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { getCssDeclarations, readCss } from '../../testing';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs';

import type { TTabsVariant } from './tabs';

const css = readCss('components/tabs/tabs.module.css');

const renderTabs = (variant: TTabsVariant = 'block') =>
  render(
    <Tabs defaultValue="entries">
      <TabsList aria-label="Chứng từ" variant={variant}>
        <TabsTrigger value="entries">Hạch toán</TabsTrigger>
        <TabsTrigger value="tax">Thuế</TabsTrigger>
        <TabsTrigger value="files">Đính kèm</TabsTrigger>
      </TabsList>
      <TabsContent value="entries">Dòng hạch toán</TabsContent>
      <TabsContent value="tax">Thông tin thuế</TabsContent>
      <TabsContent value="files">Tệp</TabsContent>
    </Tabs>,
  );

describe('Tabs', () => {
  it('shows the panel of the selected tab only', () => {
    renderTabs();
    expect([
      screen.getByRole('tab', { name: 'Hạch toán' }).getAttribute('aria-selected'),
      screen.getByRole('tabpanel').textContent,
    ]).toEqual(['true', 'Dòng hạch toán']);
  });

  it('switches tab on click', async () => {
    renderTabs('line');
    await userEvent.click(screen.getByRole('tab', { name: 'Thuế' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Thông tin thuế');
  });

  it('moves between tabs with the arrow, Home and End keys', async () => {
    renderTabs();
    await userEvent.click(screen.getByRole('tab', { name: 'Hạch toán' }));
    await userEvent.keyboard('{ArrowRight}');
    const afterRight = document.activeElement?.textContent;
    await userEvent.keyboard('{End}');
    const afterEnd = document.activeElement?.textContent;
    await userEvent.keyboard('{ArrowRight}');
    expect([afterRight, afterEnd, document.activeElement?.textContent]).toEqual([
      'Thuế',
      'Đính kèm',
      'Hạch toán',
    ]);
  });

  it('keeps only the selected tab in the Tab order', () => {
    renderTabs();
    expect(screen.getAllByRole('tab').map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
  });
});

describe('Tabs hover (Figma Ready for dev)', () => {
  it('turns an unselected, enabled tab foreground on hover', () => {
    expect(
      getCssDeclarations(css, ".trigger[aria-selected='false']:not(:disabled):hover").color,
    ).toBe('var(--mindra-foreground)');
  });
});
