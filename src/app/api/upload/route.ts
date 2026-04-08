import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import connectToDatabase from '@/lib/db';
import DocumentModel from '@/models/Document';
import { documentQueue } from '@/lib/queue';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    // Validate file type
    if (file.type !== 'application/pdf') {
      return NextResponse.json(
        { error: 'Invalid file type. Only PDFs are allowed.' },
        { status: 400 }
      );
    }

    // Prepare upload directory
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    try {
      await fs.access(uploadDir);
    } catch {
      await fs.mkdir(uploadDir, { recursive: true });
    }

    // Clean filename to avoid issues
    const safeFileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
    const filePath = path.join(uploadDir, safeFileName);
    const fileUrl = `/uploads/${safeFileName}`; // Public URL relative path

    // ArrayBuffer to Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Write file to local disk
    await fs.writeFile(filePath, buffer);

    // Store metadata in MongoDB
    await connectToDatabase();
    const newDocument = await DocumentModel.create({
      fileName: file.name,
      fileUrl: fileUrl, // Let's store the relative path. Full local path can be reconstructed if needed.
      status: 'processing',
    });

    // Add job to BullMQ queue
    // We send filePath along with fileUrl so workers have direct filesystem access if they are on the same machine.
    await documentQueue.add('process-pdf', {
      fileId: newDocument._id.toString(),
      fileName: file.name,
      fileUrl: fileUrl,
      filePath: filePath, // Good to include both URL and absolute local path for workers
    });

    return NextResponse.json(
      {
        message: 'File uploaded successfully',
        documentId: newDocument._id,
        fileUrl: fileUrl,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error in /api/upload:', error);
    return NextResponse.json(
      { error: 'Internal server error during upload.' },
      { status: 500 }
    );
  }
}
