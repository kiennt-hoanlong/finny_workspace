import { EPermissionAction } from '@finny/shared';
import { cleanup, screen, waitFor, within } from '@testing-library/react';

import {
  FIN01_FORMS,
  FIN02_FORMS,
  renderFin02App,
  serveFin02,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from './router';

const { View, Create, Update, Delete, ChangePolicy } = EPermissionAction;

/** What a box to choose from shows: its choice, or its hint when nothing is chosen. */
const readBox = (box: HTMLElement): string =>
  box instanceof HTMLInputElement ? box.value || box.placeholder : box.textContent.trim();

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  Element.prototype.scrollIntoView = vi.fn();
  serveFin02();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('every box to choose from in a form of FIN-01, FIN-02', () => {
  it.each([...FIN01_FORMS, ...FIN02_FORMS])(
    'FIN-01 US-07 H122, US-09 H145; FIN-02 US-01 H87, US-03 H133 $name: neither the box nor a choice of its list is blank',
    async ({ route, permissions, serve, open }) => {
      serve?.();
      const { queryClient } = renderFin02App({
        routes,
        route,
        actions: [View, Create, Update, Delete, ChangePolicy],
        permissions,
      });
      await open();
      const form = await screen.findByRole('dialog');
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      // The fields are here, not the wait for what they choose from.
      expect(form.querySelector('input, textarea, select')).toBeInTheDocument();

      const blankBoxes = within(form)
        .queryAllByRole('combobox')
        .filter((box) => readBox(box) === '')
        .map(({ id }) => id);
      const blankChoices = [...form.querySelectorAll('option')]
        .filter(({ textContent }) => textContent.trim() === '')
        .map((option) => option.closest('select')?.name);
      expect({ blankBoxes, blankChoices }).toEqual({ blankBoxes: [], blankChoices: [] });
    },
  );
});
