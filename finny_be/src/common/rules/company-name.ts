/**
 * How refusals and control notices name a company: its short name, the one shown in the company
 * switcher (Bảng 4.6 row 3), or its name when it has none.
 */
export const displayCompanyName = ({
  name,
  shortName,
}: {
  name: string;
  shortName: string | null;
}): string => shortName ?? name;
