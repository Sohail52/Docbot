export interface DocumentType {
  _id: string;
  fileName: string;
  status: 'processing' | 'completed' | 'failed';
  createdAt: string;
}

export interface MessageType {
  role: 'user' | 'assistant';
  content: string;
}
