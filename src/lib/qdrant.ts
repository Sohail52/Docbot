import { QdrantClient } from '@qdrant/js-client-rest';

const QDRANT_URL = process.env.QDRANT_URL || 'http://localhost:6333';
const QDRANT_API_KEY = process.env.QDRANT_API_KEY;

/**
 * Singleton Qdrant Client connection
 */
let cachedQdrant = (global as any).qdrant as QdrantClient;

if (!cachedQdrant) {
  cachedQdrant = (global as any).qdrant = new QdrantClient({
    url: QDRANT_URL,
    apiKey: QDRANT_API_KEY,
  });
}

const qdrant = cachedQdrant;

export default qdrant;
