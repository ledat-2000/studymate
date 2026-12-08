import { evictDisconnectedSearcher } from '../modules/matching/matching.service.js';

export async function evictDisconnectedSearchUserOrNoop(userId: string): Promise<void> {
  await evictDisconnectedSearcher(userId);
}
