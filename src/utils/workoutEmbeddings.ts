import { embedWorkoutText } from '../services/aiService';

export interface EmbeddableWorkout {
  id: string;
  summaryText: string;
  createdAt?: string;
}

const vectorCache = new Map<string, number[]>();

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export async function getCachedEmbedding(text: string): Promise<number[]> {
  const key = text.trim().toLowerCase();
  const hit = vectorCache.get(key);
  if (hit) return hit;

  const [vector] = await embedWorkoutText([text.trim()]);
  if (!vector) {
    throw new Error('No embedding returned for workout text.');
  }
  vectorCache.set(key, vector);
  return vector;
}

export async function findSimilarWorkouts<T extends EmbeddableWorkout>(
  query: string,
  workouts: T[],
  limit = 3
): Promise<Array<{ workout: T; score: number }>> {
  const trimmed = query.trim();
  if (!trimmed || workouts.length === 0) return [];

  const queryVec = await getCachedEmbedding(trimmed);
  const candidates = workouts.slice(0, 30); // Cap fan-out for fast demos

  const scored = await Promise.all(
    candidates.map(async (workout) => {
      const vec = await getCachedEmbedding(workout.summaryText);
      return { workout, score: cosineSimilarity(queryVec, vec) };
    })
  );

  return scored
    .filter((item) => item.score > 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}