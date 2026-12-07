import { render, screen } from '@testing-library/react';

import { Input } from '../input';
import { Field, FieldError, FieldGroup, FieldLabel } from './field';

describe('Field', () => {
  it('labels its control through htmlFor', () => {
    render(
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input id="email" />
        </Field>
      </FieldGroup>,
    );
    expect(screen.getByLabelText('Email')).toHaveAttribute('id', 'email');
  });

  it('announces the error message', () => {
    render(<FieldError>Email không hợp lệ</FieldError>);
    expect(screen.getByRole('alert')).toHaveTextContent('Email không hợp lệ');
  });

  it('renders nothing when there is no error', () => {
    render(<FieldError />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('groups the label and control', () => {
    render(
      <Field>
        <FieldLabel htmlFor="name">Tên</FieldLabel>
        <Input id="name" />
      </Field>,
    );
    expect(screen.getByRole('group')).toContainElement(screen.getByLabelText('Tên'));
  });

  it('puts the label on the left in the horizontal layout of voucher forms', () => {
    const { container } = render(
      <>
        <Field>
          <FieldLabel htmlFor="a">Đối tượng</FieldLabel>
          <Input id="a" />
        </Field>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="b">Đối tượng</FieldLabel>
          <Input id="b" />
        </Field>
      </>,
    );
    const [vertical, horizontal] = [...container.querySelectorAll('[role="group"]')];
    expect(horizontal?.className).not.toBe(vertical?.className);
  });
});
