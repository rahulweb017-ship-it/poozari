import { ChadhavaStatus } from '@poozari/shared';

/** Badge colours for a chadhava order's status. */
export const CHADHAVA_STATUS_TONE: Record<string, string> = {
  [ChadhavaStatus.PENDING_PAYMENT]: 'bg-amber-50 text-amber-700',
  [ChadhavaStatus.CONFIRMED]: 'bg-sky-50 text-sky-700',
  [ChadhavaStatus.COMPLETED]: 'bg-emerald-50 text-emerald-700',
  [ChadhavaStatus.CANCELLED]: 'bg-gray-100 text-gray-500',
};
