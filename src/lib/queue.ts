import { Queue } from 'bullmq';
import redis from './redis';

/**
 * We reuse our global, singleton ioredis connection
 */
export const documentQueue = new Queue('document-processing-queue', {
  connection: {
    host: '127.0.0.1',
    port: 6379
  },
});
