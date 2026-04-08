const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { QdrantClient } = require('@qdrant/js-client-rest');
const Redis = require('ioredis');

async function cleanup() {
  console.log("Starting full reset & duplicate cleanup...");

  // 1. Delete physical files
  const uploadsDir = path.join(__dirname, 'public', 'uploads');
  if (fs.existsSync(uploadsDir)) {
    const files = fs.readdirSync(uploadsDir);
    for (const file of files) {
      if (file !== '.gitkeep' && file !== '.keep') {
        fs.unlinkSync(path.join(uploadsDir, file));
      }
    }
    console.log(`Deleted ${files.length} files from public/uploads.`);
  }

  // 2. Clear MongoDB
  try {
    const MONGODB_URI = "mongodb://127.0.0.1:27017/chatpot";
    await mongoose.connect(MONGODB_URI);
    const db = mongoose.connection.db;
    await db.collection('documents').deleteMany({});
    console.log("Cleared MongoDB 'documents' collection.");
    await mongoose.disconnect();
  } catch (err) {
    console.warn("MongoDB cleanup error (maybe DB is down):", err.message);
  }

  // 3. Clear Redis (BullMQ Queues)
  try {
    const redis = new Redis({ host: '127.0.0.1', port: 6379 });
    await redis.flushdb();
    console.log("Flushed Redis DB (cleared all BullMQ jobs).");
    await redis.quit();
  } catch (err) {
    console.warn("Redis cleanup error (maybe Redis is down):", err.message);
  }

  // 4. Clear Qdrant Collection
  try {
    const qdrant = new QdrantClient({ url: 'http://127.0.0.1:6333' });
    const cols = await qdrant.getCollections();
    if (cols.collections.some(c => c.name === 'documents')) {
      await qdrant.deleteCollection('documents');
      console.log("Deleted Qdrant 'documents' collection.");
    } else {
       console.log("Qdrant 'documents' collection not found, skipping.");
    }
  } catch (err) {
    console.warn("Qdrant cleanup error (maybe Qdrant is down):", err.message);
  }

  console.log("Cleanup complete!");
}

cleanup().catch(console.error);
