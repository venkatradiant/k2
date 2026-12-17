import type { BenchmarkState } from '@/domain/journeys';

export const benchmarkFill: Record<BenchmarkState, string> = {
  'On track': 'bg-success',
  'At risk': 'bg-warning',
  Breached: 'bg-destructive',
};
