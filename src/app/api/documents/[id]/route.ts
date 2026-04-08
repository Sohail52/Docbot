import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import connectToDatabase from '@/lib/db';
import DocumentModel from '@/models/Document';
import qdrant from '@/lib/qdrant';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await connectToDatabase();

    const doc = await DocumentModel.findById(id);
    if (!doc) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    // 1. Delete physical file securely avoiding traversal
    if (doc.filePath) {
      const publicPath = path.join(process.cwd(), 'public');
      const safePath = path.resolve(publicPath, doc.filePath.replace(/^\//, ''));
      if (safePath.startsWith(publicPath) && fs.existsSync(safePath)) {
        fs.unlinkSync(safePath);
      }
    }

    // 2. Delete from Qdrant gracefully
    try {
      await qdrant.delete('documents', {
        filter: {
          must: [
            {
              key: 'documentId',
              match: { value: id }
            }
          ]
        }
      });
    } catch (e: any) {
      console.warn("Qdrant deletion minor failure (could be empty or missing):", e.message);
    }

    // 3. Delete from MongoDB
    await DocumentModel.findByIdAndDelete(id);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Failed to delete document:", err.message);
    return NextResponse.json({ error: 'Internal server error while deleting' }, { status: 500 });
  }
}
