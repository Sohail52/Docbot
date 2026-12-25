import qdrant from './qdrant';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { EMBEDDING_MODEL } from './embeddings';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

interface SearchResult {
  text: string;
  score: number;
  chunkIndex: number;
  fileName: string;
}

interface RerankedResult {
  text: string;
  rerankScore: number;
  originalScore: number;
  chunkIndex: number;
  fileName: string;
}

async function getEmbedding(text: string): Promise<number[]> {
  const model = genAI.getGenerativeModel({ model: EMBEDDING_MODEL });
  const result = await model.embedContent(text);
  return result.embedding.values;
}

function deduplicateChunks(results: SearchResult[], threshold: number = 0.85): SearchResult[] {
  const seen = new Set<string>();
  const deduplicated: SearchResult[] = [];
  
  for (const result of results) {
    const normalized = result.text.toLowerCase().replace(/\s+/g, ' ').trim();
    let isDuplicate = false;
    
    for (const seenText of seen) {
      const similarity = calculateSimilarity(normalized, seenText);
      if (similarity > threshold) {
        isDuplicate = true;
        break;
      }
    }
    
    if (!isDuplicate) {
      seen.add(normalized);
      deduplicated.push(result);
    }
  }
  
  return deduplicated;
}

function calculateSimilarity(text1: string, text2: string): number {
  const words1 = new Set(text1.split(' '));
  const words2 = new Set(text2.split(' '));
  const intersection = new Set([...words1].filter(x => words2.has(x)));
  const union = new Set([...words1, ...words2]);
  return intersection.size / union.size;
}

async function rerankChunks(query: string, chunks: SearchResult[]): Promise<RerankedResult[]> {
  if (chunks.length === 0) return [];
  
  const queryWords = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  
  const reranked: RerankedResult[] = chunks.map(chunk => {
    const textLower = chunk.text.toLowerCase();
    
    let rerankScore = chunk.score;
    
    const exactMatches = queryWords.filter(w => textLower.includes(w)).length;
    rerankScore += exactMatches * 0.1;
    
    const queryTerms = query.toLowerCase().replace(/[^\w\s]/g, ' ');
    const queryPhrases = queryTerms.split(/\s+/)
      .filter(p => p.length > 3)
      .slice(0, 3);
    
    for (const phrase of queryPhrases) {
      if (textLower.includes(phrase)) {
        rerankScore += 0.15;
      }
    }
    
    rerankScore = Math.min(rerankScore, 1.0);
    
    return {
      text: chunk.text,
      rerankScore,
      originalScore: chunk.score,
      chunkIndex: chunk.chunkIndex,
      fileName: chunk.fileName
    };
  });
  
  reranked.sort((a, b) => b.rerankScore - a.rerankScore);
  
  return reranked;
}

function mergeRelatedChunks(chunks: RerankedResult[], maxTokens: number = 4000): string {
  const mergedContext: string[] = [];
  let currentTokens = 0;
  
  for (const chunk of chunks) {
    const chunkTokens = Math.ceil(chunk.text.length / 4);
    
    if (currentTokens + chunkTokens <= maxTokens) {
      mergedContext.push(chunk.text);
      currentTokens += chunkTokens;
    } else if (mergedContext.length === 0) {
      const truncated = chunk.text.slice(0, maxTokens * 4);
      mergedContext.push(truncated + '...');
      break;
    } else {
      break;
    }
  }
  
  return mergedContext.join('\n\n---\n\n');
}

export async function advancedSearch(
  query: string,
  fileId: string,
  topK: number = 8,
  returnTop: number = 4,
  minRelevanceScore: number = 0.3
): Promise<{ context: string; found: boolean }> {
  try {
    const queryVector = await getEmbedding(query);
    
    const searchResults = await qdrant.search('documents', {
      vector: queryVector,
      limit: topK,
      filter: {
        must: [
          {
            key: 'documentId',
            match: { value: fileId }
          }
        ]
      }
    });
    
    if (searchResults.length === 0) {
      return { context: '', found: false };
    }
    
    const chunks: SearchResult[] = searchResults.map((result: any) => ({
      text: result.payload?.text || '',
      score: result.score || 0,
      chunkIndex: result.payload?.chunkIndex || 0,
      fileName: result.payload?.fileName || ''
    })).filter(c => c.text.length > 0);
    
    const deduplicated = deduplicateChunks(chunks);
    
    const reranked = await rerankChunks(query, deduplicated);
    
    const topResults = reranked
      .filter(r => r.rerankScore >= minRelevanceScore)
      .slice(0, returnTop);
    
    if (topResults.length === 0) {
      return { context: '', found: false };
    }
    
    const context = mergeRelatedChunks(topResults);
    
    return { context, found: true };
    
  } catch (error) {
    // Rethrow so an outage isn't reported to the user as "Not found in document".
    console.error('Advanced search error:', error);
    throw error;
  }
}
