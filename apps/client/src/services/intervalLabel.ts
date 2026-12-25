export const intervalLabel = (low: number, high: number): string => {
  if (low === 24 && high === 24) return 'פעם ביום';
  if (low === high) return `${low} שעות`;
  return `${low}–${high} שעות`;
};
