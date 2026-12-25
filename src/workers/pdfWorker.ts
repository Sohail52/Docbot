import { Worker, Job } from 'bullmq';
import { promises as fs } from 'fs';
import pdfParse from 'pdf-parse';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { GoogleGenerativeAI } from '@google/generative-ai';
import crypto from 'crypto';

import connectToDatabase from '../lib/db';
import DocumentModel from '../models/Document';
import { REDIS_URL } from '../lib/redis';
import { EMBEDDING_MODEL, EMBEDDING_SIZE } from '../lib/embeddings';
import qdrant from '../lib/qdrant';

if (!process.env.GEMINI_API_KEY) {
  console.error("Missing GEMINI_API_KEY environment variable");
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const processPdfJob = async (job: Job) => {
  const { fileId, fileName, filePath } = job.data;
  console.log(`Processing job for file ID: ${fileId}, name: ${fileName}`);

  try {
    // 1. Connect to DB to ensure Mongoose is ready
    await connectToDatabase();

    // 2. Read file & parse PDF
    const dataBuffer = await fs.readFile(filePath);
    // pdf-parse can fail on the first small PDF when given a Node Buffer; a plain Uint8Array works.
    const parsedPdf = await pdfParse(new Uint8Array(dataBuffer) as Buffer);
    const text = parsedPdf.text;
    
    console.log(`Successfully parsed PDF '${fileName}'. Extracted ${text.length} characters.`);

    // 3. Enhanced Semantic Chunking with Structure Preservation
    const cleanedText = text
      .split(/\n{3,}/)
      .map(para => para.replace(/\n+/g, ' ').trim())
      .filter(para => para.length > 50);

    const headings = text.match(/^#{1,6}\s+.+$/gm) || [];
    const sectionMarkers = text.match(/(?:^|\n)(?:[A-Z][^.!?]*:)/gm) || [];

    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 800,
      chunkOverlap: 150,
      separators: ['\n\n', '\n', '. ', ' ', ''],
    });

    const docs = await splitter.createDocuments([cleanedText.join('\n\n')]);
    console.log(`Segmented PDF into ${docs.length} semantic chunks with structure preservation.`);
    if (docs.length === 0) {
      throw new Error('No readable text found. The PDF may be a scan.');
    }

    // 4. Qdrant Setup verification
    const { exists } = await qdrant.collectionExists('documents');
    if (!exists) {
      console.log('Collection "documents" not found in Qdrant. Creating it...');
      await qdrant.createCollection('documents', {
        vectors: { size: EMBEDDING_SIZE, distance: 'Cosine' },
      });
    } else {
      // Never delete the collection here: it holds the vectors of every uploaded document.
      const { config } = await qdrant.getCollection('documents');
      const vectorSize = config.params.vectors?.size;
      if (vectorSize !== EMBEDDING_SIZE) {
        throw new Error(
          `Collection "documents" has vector size ${vectorSize}, expected ${EMBEDDING_SIZE}. Migrate it before uploading.`
        );
      }
    }

    // 5. Generate embeddings and construct vector points
    const model = genAI.getGenerativeModel({ model: EMBEDDING_MODEL });
    const points = [];
    
    console.log('Generating Gemini embeddings...');
    for (let i = 0; i < docs.length; i++) {
        const chunkText = docs[i].pageContent;
        const result = await model.embedContent(chunkText);
        const embedding = result.embedding.values;
        
        // Look the chunk up once; searching the full text for every heading is very slow on long PDFs.
        const chunkPos = text.indexOf(chunkText);
        const isJustBefore = (marker: string, maxDistance: number) => {
          const markerPos = text.indexOf(marker);
          return markerPos < chunkPos && chunkPos - markerPos < maxDistance;
        };

        const nearestHeading = (chunkPos >= 0 && headings.find(h => isJustBefore(h, 500))) || null;
        const nearestSection = (chunkPos >= 0 && sectionMarkers.find(s => isJustBefore(s, 300)))
          || null;
        const sectionLabel = nearestSection?.replace(/\n/g, '').trim();

        points.push({
          id: crypto.randomUUID(),
          vector: embedding,
          payload: {
            documentId: fileId,
            fileName: fileName,
            text: chunkText,
            chunkIndex: i,
            section: nearestHeading?.replace(/^#+\s+/, '') || sectionLabel || 'General',
            chunkSize: chunkText.length
          }
        });
    }

    // 6. Push to Qdrant
    if (points.length > 0) {
      console.log(`Uploading ${points.length} vectors to Qdrant...`);
      // Send in batches: one request for a long PDF can exceed Qdrant's request size limit.
      for (let i = 0; i < points.length; i += 100) {
        await qdrant.upsert('documents', { wait: true, points: points.slice(i, i + 100) });
      }
    }

    // 7. Update MongoDB Tracking
    await DocumentModel.findByIdAndUpdate(fileId, { status: 'completed' });
    console.log(`Success! Pipeline complete for file ${fileName}. MongoDB status marked as 'completed'.`);
    
  } catch (error) {
    console.error(`Error processing job for file ${fileName}:`, error);
    // Mark as failed in Mongo if any crash occurs
    try {
      await connectToDatabase();
      await DocumentModel.findByIdAndUpdate(fileId, { status: 'failed' });
    } catch (mongoErr) {
       console.error("Failed to update MongoDB after a job crash", mongoErr);
    }
    throw error;
  }
};

export const worker = new Worker('document-processing-queue', processPdfJob, {
   connection: { url: REDIS_URL },
   concurrency: 1 // process one by one
});

worker.on('ready', () => {
  console.log('----------------------------------------------------');
  console.log('⚡ BullMQ PDF Worker is ready and listening for jobs...');
  console.log('----------------------------------------------------');
});

worker.on('failed', (job, err) => {
  console.error(`❌ Job ${job?.id} completely failed with error: ${err.message}`);
});
