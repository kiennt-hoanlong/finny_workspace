import { useState } from 'react';

import {
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  GridTreeCell,
} from '../../components';
import { CHART_OF_ACCOUNTS } from '../sample-data';
import styles from './sections.module.css';

import type { TTreeNodeKind } from '../../components';
import type { IAccountNode } from '../sample-data';

interface IVisibleNode {
  node: IAccountNode;
  level: number;
  kind: TTreeNodeKind;
}

/** Rows shown for the open branches, depth first. */
const getVisibleNodes = (
  nodes: IAccountNode[],
  expanded: ReadonlySet<string>,
  level = 0,
): IVisibleNode[] =>
  nodes.flatMap((node) => {
    if (!node.children) return [{ node, level, kind: 'leaf' as const }];
    const isOpen = expanded.has(node.code);
    const row: IVisibleNode = { node, level, kind: isOpen ? 'expanded' : 'collapsed' };
    return isOpen ? [row, ...getVisibleNodes(node.children, expanded, level + 1)] : [row];
  });

/** Chart of accounts (Figma "Hệ thống tài khoản"): tree cells with lock. */
export const TreeGridDemo = () => {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set(['111']));

  const toggle = (code: string) =>
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  return (
    <div className={styles.gridFrame}>
      <DataGrid aria-label="Hệ thống tài khoản">
        <GridHead>
          <GridRow>
            <GridHeaderCell>Số hiệu</GridHeaderCell>
            <GridHeaderCell>Tên tài khoản</GridHeaderCell>
            <GridHeaderCell>Tính chất</GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {getVisibleNodes(CHART_OF_ACCOUNTS, expanded).map(({ node, level, kind }) => (
            <GridRow key={node.code}>
              <GridTreeCell
                isLocked={node.isLocked}
                kind={kind}
                level={level}
                lockLabel="Không được hạch toán tại pháp nhân này"
                onToggle={() => toggle(node.code)}
                toggleLabel={`Tài khoản ${node.code}`}
              >
                {node.code}
              </GridTreeCell>
              <GridCell>{node.name}</GridCell>
              <GridCell>{node.nature}</GridCell>
            </GridRow>
          ))}
        </GridBody>
      </DataGrid>
    </div>
  );
};
