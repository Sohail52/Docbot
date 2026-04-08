import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import DocumentModel from '@/models/Document';

export async function GET() {
  try {
    await connectToDatabase();
    
    // Sort visually by mostly recent uploaded first
    const documents = await DocumentModel.find({})
      .select('_id fileName status createdAt')
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(documents, { status: 200 });
  } catch (error: any) {
    console.error('Error fetching documents:', error.message);
    return NextResponse.json(
      { error: 'Internal server error while fetching documents' },
      { status: 500 }
    );
  }
}
