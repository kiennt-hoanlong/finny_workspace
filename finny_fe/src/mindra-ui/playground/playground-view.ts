import stylesJson from '../figma/styles.json';
import variablesJson from '../figma/variables.json';
import {
  getCollection,
  parseFigmaSnapshot,
  toCssVar,
  toTypographyClass,
} from '../scripts/token-builders';

import type { IFigmaCollection, IFigmaVariable } from '../scripts/token-builders';

export interface IPlaygroundToken {
  name: string;
  cssVar: string;
  /** What the playground prints next to the sample: a hex color or a px size. */
  value: string;
}

export interface IPrimitiveGroup {
  name: string;
  tokens: IPlaygroundToken[];
}

export interface ISemanticColor {
  name: string;
  cssVar: string;
  light: string;
  dark: string;
}

export interface IPlaygroundStyle {
  name: string;
  /** Typography class (`mindra-text-sm-medium`) or shadow variable (`--mindra-shadow-lg`). */
  className: string;
}

export interface IPlaygroundView {
  primitiveGroups: IPrimitiveGroup[];
  semanticColors: ISemanticColor[];
  spacing: IPlaygroundToken[];
  radius: IPlaygroundToken[];
  borderWidth: IPlaygroundToken[];
  textStyles: IPlaygroundStyle[];
  shadows: IPlaygroundStyle[];
}

const getRawValue = (variable: IFigmaVariable, mode: string): string | number => {
  const value = variable.values[mode];
  if (value === undefined || typeof value === 'object') {
    throw new Error(`Playground: "${variable.name}" has no raw value in mode "${mode}"`);
  }
  return value;
};

const WHITE_BLACK_GROUP = 'white-black';

/** `color/brand/700` → `brand`; `color/white`, `color/black-a50` → `white-black`. */
const getPaletteName = (name: string): string => {
  const parts = name.split('/');
  return parts.length > 2 ? (parts[1] ?? WHITE_BLACK_GROUP) : WHITE_BLACK_GROUP;
};

const getPrimitiveGroups = (primitives: IFigmaCollection): IPrimitiveGroup[] => {
  const groups = new Map<string, IPlaygroundToken[]>();
  primitives.variables.forEach((variable) => {
    const palette = getPaletteName(variable.name);
    const token = {
      name: variable.name,
      cssVar: toCssVar(variable.name),
      value: String(getRawValue(variable, 'Value')),
    };
    groups.set(palette, [...(groups.get(palette) ?? []), token]);
  });
  return [...groups].map(([name, tokens]) => ({ name, tokens }));
};

const getSemanticColors = (color: IFigmaCollection, primitives: IFigmaCollection) => {
  const hexByName = new Map(
    primitives.variables.map((variable) => [variable.name, String(getRawValue(variable, 'Value'))]),
  );
  const resolve = (variable: IFigmaVariable, mode: string): string => {
    const value = variable.values[mode];
    if (typeof value === 'object') return hexByName.get(value.alias) ?? value.alias;
    return String(value);
  };
  const [light = 'Light', dark = 'Dark'] = color.modes;
  return color.variables.map((variable) => ({
    name: variable.name,
    cssVar: toCssVar(variable.name),
    light: resolve(variable, light),
    dark: resolve(variable, dark),
  }));
};

const getScale = (dimension: IFigmaCollection, prefix: string): IPlaygroundToken[] =>
  dimension.variables
    .filter((variable) => variable.name.startsWith(prefix))
    .map((variable) => ({ variable, size: Number(getRawValue(variable, 'Value')) }))
    .sort((a, b) => a.size - b.size)
    .map(({ variable, size }) => ({
      name: variable.name,
      cssVar: toCssVar(variable.name),
      value: `${size}px`,
    }));

/** Everything the playground shows, read from the committed Figma snapshot. */
export const getPlaygroundView = (): IPlaygroundView => {
  const snapshot = parseFigmaSnapshot(variablesJson, stylesJson);
  const primitives = getCollection(snapshot, 'Primitives');
  const dimension = getCollection(snapshot, 'Dimension');
  return {
    primitiveGroups: getPrimitiveGroups(primitives),
    semanticColors: getSemanticColors(getCollection(snapshot, 'Color'), primitives),
    spacing: getScale(dimension, 'space/'),
    radius: getScale(dimension, 'radius/'),
    borderWidth: getScale(dimension, 'border-width/'),
    textStyles: snapshot.textStyles.map(({ name }) => ({
      name,
      className: toTypographyClass(name),
    })),
    shadows: snapshot.effectStyles.map(({ name }) => ({ name, className: toCssVar(name) })),
  };
};
