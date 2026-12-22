import type { SessionCategory } from '../types';

export interface CategoryColor {
  background: string;
  text: string;
}

const CATEGORY_COLORS: Record<SessionCategory, CategoryColor> = {
  Mathematics: { background: '#E0E7FF', text: '#3730A3' },
  Science: { background: '#DCFCE7', text: '#166534' },
  Programming: { background: '#E0F2FE', text: '#075985' },
  Language: { background: '#FCE7F3', text: '#9D174D' },
  Business: { background: '#FEF3C7', text: '#92400E' },
  Engineering: { background: '#FFEDD5', text: '#9A3412' },
  Humanities: { background: '#EDE9FE', text: '#5B21B6' },
};

export function getCategoryColor(category: SessionCategory): CategoryColor {
  return CATEGORY_COLORS[category] ?? { background: '#F1F5F9', text: '#475569' };
}
