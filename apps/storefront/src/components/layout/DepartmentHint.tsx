'use client';

import { useEffect } from 'react';
import type { ShopDepartment } from '@fadenwerk/shared';

export const DEPARTMENT_EVENT = 'fw:department';

/**
 * Pages outside /women and /men (e.g. a product page) tell the header which department
 * they belong to, so the Women/Men switch and mega menu match what the shopper is looking at.
 */
export function DepartmentHint({ department }: { department: ShopDepartment }) {
  useEffect(() => {
    window.dispatchEvent(new CustomEvent<ShopDepartment>(DEPARTMENT_EVENT, { detail: department }));
  }, [department]);
  return null;
}
