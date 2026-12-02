import type { Attempt, Boulder, BoulderReview, Comment, GymArea } from '../types';
import { useGymIndexes } from '../context/GymContext';
import {
  EMPTY_AREAS,
  EMPTY_ATTEMPTS,
  EMPTY_BOULDERS,
  EMPTY_COMMENTS,
  EMPTY_REVIEWS
} from '../context/gym/indexes';

export function useBoulderById(boulderId: string | null | undefined): Boulder | undefined {
  const { bouldersById } = useGymIndexes();
  return boulderId ? bouldersById.get(boulderId) : undefined;
}

export function useBouldersInArea(areaId: string | null | undefined): Boulder[] {
  const { bouldersByArea } = useGymIndexes();
  return (areaId && bouldersByArea.get(areaId)) || EMPTY_BOULDERS;
}

export function useAreaById(areaId: string | null | undefined): GymArea | undefined {
  const { areasById } = useGymIndexes();
  return areaId ? areasById.get(areaId) : undefined;
}

export function useAreasForGym(gymId: string | null | undefined): GymArea[] {
  const { areasByGym } = useGymIndexes();
  return (gymId && areasByGym.get(gymId)) || EMPTY_AREAS;
}

export function useBoulderAttempts(boulderId: string | null | undefined): Attempt[] {
  const { attemptsByBoulder } = useGymIndexes();
  return (boulderId && attemptsByBoulder.get(boulderId)) || EMPTY_ATTEMPTS;
}

export function useUserAttemptOnBoulder(
  boulderId: string | null | undefined,
  userId?: string
): Attempt | undefined {
  const { getUserAttemptOnBoulder } = useGymIndexes();
  return boulderId ? getUserAttemptOnBoulder(boulderId, userId) : undefined;
}

export function useBoulderComments(boulderId: string | null | undefined): Comment[] {
  const { commentsByBoulder } = useGymIndexes();
  return (boulderId && commentsByBoulder.get(boulderId)) || EMPTY_COMMENTS;
}

export function useBoulderReviews(boulderId: string | null | undefined): BoulderReview[] {
  const { reviewsByBoulder } = useGymIndexes();
  return (boulderId && reviewsByBoulder.get(boulderId)) || EMPTY_REVIEWS;
}
