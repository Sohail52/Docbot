import { NextRequest, NextResponse } from 'next/server';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { PromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { advancedSearch } from '@/lib/retrieval';

export async function POST(req: NextRequest) {
  try {
    const { query, fileId } = await req.json();
    console.log(`[Chat API] Received query="${query}", fileId="${fileId}"`);

    if (!query || !fileId) {
      return NextResponse.json({ error: 'Missing query or fileId' }, { status: 400 });
    }

    if (!process.env.GEMINI_API_KEY) {
      throw new Error('Missing GEMINI_API_KEY');
    }

    console.log('[Chat API] Starting advanced search with reranking...');
    const { context, found } = await advancedSearch(query, fileId, 8, 4, 0.3);

    if (!found) {
      console.log('[Chat API] No relevant chunks found');
      return new Response('Not found in document', {
        headers: { 'Content-Type': 'text/plain' }
      });
    }

    console.log('[Chat API] Found relevant context, initializing LLM...');

    const llm = new ChatGoogleGenerativeAI({
      model: "gemini-2.5-flash",
      apiKey: process.env.GEMINI_API_KEY,
    });

    const promptText = `
You are a smart RAG assistant. Internally classify the query, then respond accordingly.

RULES:
- Retrieval (facts, numbers, lists): Answer strictly from context. If not found → "Not found in document"
- Transformation (rewrite, summarize, improve): Use context as source, generate better version. Never refuse.
- Reasoning (analyze, compare, evaluate): Use context as evidence, add logical insights.

IMPORTANT:
- Never hallucinate facts outside context
- Never show classification labels
- Never refuse transformation tasks
- Prioritize usefulness

---

CONTEXT:
{context}

QUESTION:
{question}

ANSWER:`;

    const prompt = PromptTemplate.fromTemplate(promptText);
    const parser = new StringOutputParser();
    const chain = prompt.pipe(llm).pipe(parser);

    const chainStream = await chain.stream({
      context,
      question: query
    });

    const readableStream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        try {
          for await (const chunk of chainStream) {
            if (chunk) {
              controller.enqueue(encoder.encode(chunk));
            }
          }
          controller.close();
        } catch (err) {
          console.error("Streaming error: ", err);
          controller.error(err);
        }
      }
    });

    return new Response(readableStream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked'
      }
    });

  } catch (error: any) {
    console.error('Chat API Error:', error.message);
    return NextResponse.json(
      { error: 'Internal server error during chat processing.', details: error.message },
      { status: 500 }
    );
  }
}
