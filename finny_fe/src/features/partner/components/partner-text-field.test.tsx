import { render, screen } from '@testing-library/react';

import { PartnerTextField } from './partner-text-field';

const HINT = 'Up to 30 characters';
const ERROR = 'The partner code is taken';

describe('PartnerTextField', () => {
  it.each([
    { name: 'a hint and an error', hint: HINT, error: ERROR, read: `${HINT} ${ERROR}` },
    { name: 'an error alone', error: ERROR, read: ERROR },
    { name: 'a hint alone', hint: HINT, read: HINT },
    { name: 'neither', read: '' },
  ])('reads out $name with the box (FIN-01 mục 6 dòng 9)', ({ hint, error, read }) => {
    render(<PartnerTextField error={error} hint={hint} id="code" label="Partner code" />);

    const box = screen.getByLabelText('Partner code');
    expect(box).toHaveAccessibleDescription(read);
    expect(box.hasAttribute('aria-describedby')).toBe(read !== '');
  });

  it('reads the error out with a box that has a limit too', () => {
    render(<PartnerTextField error={ERROR} id="code" label="Partner code" maxLength={30} />);

    expect(screen.getByLabelText('Partner code')).toHaveAccessibleDescription(ERROR);
  });
});
