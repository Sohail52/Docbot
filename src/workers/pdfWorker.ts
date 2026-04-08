import { Worker, Job } from 'bullmq';
import { promises as fs } from 'fs';
import pdfParse from 'pdf-parse';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { GoogleGenerativeAI } from '@google/generative-ai';
import crypto from 'crypto';

import connectToDatabase from '../lib/db';
import DocumentModel from '../models/Document';
import redis from '../lib/redis';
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
    const parsedPdf = await pdfParse(dataBuffer);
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

    // 4. Qdrant Setup verification
    const collections = await qdrant.getCollections();
    const existingCollection = collections.collections.find(c => c.name === 'documents');
    if (!existingCollection) {
      console.log('Collection "documents" not found in Qdrant. Creating it...');
      await qdrant.createCollection('documents', {
        vectors: {
          size: 3072, // The size output for Gemini embedding-2-preview
          distance: 'Cosine',
        }
      });
    } else {
      const vectorSize = (existingCollection as any).vectors?.size;
      if (vectorSize !== 3072) {
        console.log(`Collection has wrong vector size (${vectorSize}). Deleting and recreating...`);
        await qdrant.deleteCollection('documents');
        await qdrant.createCollection('documents', {
          vectors: {
            size: 3072,
            distance: 'Cosine',
          }
        });
      } else {
        console.log('Collection "documents" already exists with correct vector size.');
      }
    }

    // 5. Generate embeddings and construct vector points
    const model = genAI.getGenerativeModel({ model: "gemini-embedding-2-preview" });
    const points = [];
    
    console.log('Generating Gemini embeddings...');
    for (let i = 0; i < docs.length; i++) {
        const chunkText = docs[i].pageContent;
        const result = await model.embedContent(chunkText);
        const embedding = result.embedding.values;
        
        const nearestHeading = headings.find(h => 
          text.indexOf(h) < text.indexOf(chunkText) && 
          text.indexOf(chunkText) - text.indexOf(h) < 500
        ) || null;

        const nearestSection = sectionMarkers.find(s => 
          text.indexOf(s) < text.indexOf(chunkText) && 
          text.indexOf(chunkText) - text.indexOf(s) < 300
        )?.replace(/\n/g, '').trim() || null;

        points.push({
          id: crypto.randomUUID(),
          vector: embedding,
          payload: {
            documentId: fileId,
            fileName: fileName,
            text: chunkText,
            chunkIndex: i,
            section: nearestHeading?.replace(/^#+\s+/, '') || nearestSection || 'General',
            chunkSize: chunkText.length
          }
        });
    }

    // 6. Push to Qdrant
    if (points.length > 0) {
      console.log(`Uploading ${points.length} vectors to Qdrant...`);
      await qdrant.upsert('documents', { wait: true, points });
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
   connection: {
     host: '127.0.0.1',
     port: 6379
   },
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
