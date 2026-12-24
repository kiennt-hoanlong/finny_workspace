import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { I18nProvider } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';

import { RouteError } from './route-error';

const Broken = ({ error }: { error: unknown }): never => {
  throw error;
};

const renderFailingRoute = (error: unknown): void => {
  const router = createMemoryRouter([
    { path: '*', element: <Broken error={error} />, errorElement: <RouteError /> },
  ]);
  render(
    <I18nProvider locale="en">
      <RouterProvider router={router} />
    </I18nProvider>,
  );
};

describe('RouteError', () => {
  beforeEach(() => {
    // React Router reports what the boundary caught; that is the point of these tests.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the request id of the failed call that broke the page', async () => {
    renderFailingRoute(new ApiError(500, 'Internal Server Error', { requestId: 'req-42' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByText('Request ID: req-42')).toBeInTheDocument();
  });

  it('says the connection was lost when no answer came', async () => {
    renderFailingRoute(new NetworkError());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not connect to Finny. Check the network, then press Reload',
    );
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  });

  it('does not blame the connection for a bug that broke the render', async () => {
    renderFailingRoute(new TypeError("Cannot read properties of undefined (reading 'name')"));

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.queryByText(/Could not connect to Finny/)).not.toBeInTheDocument();
  });

  it('shows no request id for a failure that is not a response', async () => {
    renderFailingRoute(new Error('render failed'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.queryByText(/Request ID/)).not.toBeInTheDocument();
  });
});
