import { SEED_UPDATE_STEPS } from './seed-update.steps';

describe('the steps the command runs', () => {
  it('H17, E48 in the order of the plan: 1b before 5, and 4b not among them yet', () => {
    expect(SEED_UPDATE_STEPS.map(({ name }) => name)).toEqual([
      'pct-custom-form',
      'account-attributes',
      'account-chart-23-12',
      'report-lines-23-12',
      'sample-entries-23-12',
      'cash-flow-mappings-23-12',
      'misa-lookup-23-12',
      'linked-employee-names',
      'hr-department-flag',
      'walk-in-partner',
    ]);
  });
});
