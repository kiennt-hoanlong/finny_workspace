import { CalendarDemo } from './calendar-demo';
import { ButtonDemo, ChoiceDemo, FeedbackDemo, NavigationDemo } from './component-demos';
import { DateInputDemo } from './date-input-demo';
import { EntryGridDemo } from './entry-grid-demo';
import { FormDemo } from './form-demo';
import { ListGridDemo } from './list-grid-demo';
import { MenuDemo } from './menu-demo';
import { Section } from './section';
import { SelectDemo } from './select-demo';
import { TreeGridDemo } from './tree-grid-demo';
import { VoucherDemo } from './voucher-demo';

/** Every mindra-ui component with its Figma variants and states. */
export const ComponentsSection = () => (
  <Section title="Components">
    <h3 className="mindra-text-sm-semibold">Buttons</h3>
    <ButtonDemo />
    <h3 className="mindra-text-sm-semibold">Menu, Split Button</h3>
    <MenuDemo />
    <h3 className="mindra-text-sm-semibold">Form</h3>
    <FormDemo />
    <h3 className="mindra-text-sm-semibold">Select</h3>
    <SelectDemo />
    <h3 className="mindra-text-sm-semibold">Entry inputs (voucher form)</h3>
    <VoucherDemo />
    <h3 className="mindra-text-sm-semibold">Date Input with the calendar</h3>
    <DateInputDemo />
    <h3 className="mindra-text-sm-semibold">Calendar</h3>
    <CalendarDemo />
    <h3 className="mindra-text-sm-semibold">Data grid: list, toolbar, pagination</h3>
    <ListGridDemo />
    <h3 className="mindra-text-sm-semibold">Data grid: editable voucher lines</h3>
    <EntryGridDemo />
    <h3 className="mindra-text-sm-semibold">Data grid: tree</h3>
    <TreeGridDemo />
    <h3 className="mindra-text-sm-semibold">Checkbox, Switch, Badge</h3>
    <ChoiceDemo />
    <h3 className="mindra-text-sm-semibold">Tabs, Tooltip</h3>
    <NavigationDemo />
    <h3 className="mindra-text-sm-semibold">Callout, Dialog</h3>
    <FeedbackDemo />
  </Section>
);
