import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import redis from '@/lib/redis';
import qdrant from '@/lib/qdrant';

export async function GET() {
  const status: Record<string, string> = {
    mongodb: 'uninitialized',
    redis: 'uninitialized',
    qdrant: 'uninitialized',
  };

  try {
    // Check MongoDB
    const mongoose = await connectToDatabase();
    status.mongodb = mongoose.connection.readyState === 1 ? 'connected' : 'error';
  } catch (error) {
    status.mongodb = `error: ${(error as Error).message}`;
  }

  try {
    // Check Redis
    if (redis.status === 'wait' || redis.status === 'end') {
      await redis.connect();
    }
    const redisPing = await redis.ping();
    status.redis = redisPing === 'PONG' ? 'connected' : 'error';
  } catch (error) {
    status.redis = `error: ${(error as Error).message}`;
  } finally {
    // Note: in a real environment, you don't disconnect the singleton,
    // but reconnecting it might need logic or just let ioredis handle reconnects natively.
  }

  try {
    // Check Qdrant
    const collections = await qdrant.getCollections();
    status.qdrant = collections ? 'connected' : 'error';
  } catch (error) {
    status.qdrant = `error: ${(error as Error).message}`;
  }

  const isHealthy = Object.values(status).every((st) => st === 'connected');

  return NextResponse.json(
    { status: isHealthy ? 'ok' : 'degraded', services: status },
    { status: isHealthy ? 200 : 503 }
  );
}
