import { Queue } from 'bullmq';
import { REDIS_URL } from './redis';

export const documentQueue = new Queue('document-processing-queue', {
  connection: { url: REDIS_URL },
});
