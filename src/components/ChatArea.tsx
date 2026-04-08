"use client";

import React, { useEffect, useRef } from "react";
import { SendHorizontal, Bot, User, Sparkles, AlertCircle, Loader2 } from "lucide-react";
import { MessageType, DocumentType } from "@/lib/types";

interface ChatAreaProps {
  messages: MessageType[];
  query: string;
  setQuery: (q: string) => void;
  onChat: (e: React.FormEvent) => void;
  isChatting: boolean;
  selectedDoc: DocumentType | null;
}

const SUGGESTIONS = [
  "Summarize this document",
  "Extract key points",
  "Explain this file",
  "List important insights"
];

export function ChatArea({ messages, query, setQuery, onChat, isChatting, selectedDoc }: ChatAreaProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSuggestionClick = (text: string) => {
    setQuery(text);
  };

  if (!selectedDoc) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-white dark:bg-zinc-950 transition-colors">
        <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-500/10 rounded-3xl flex items-center justify-center mb-6 shadow-sm border border-indigo-100 dark:border-indigo-500/20">
          <Bot className="w-10 h-10 text-indigo-500" />
        </div>
        <h3 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100 mb-2">Welcome to DocBot</h3>
        <p className="text-zinc-500 dark:text-zinc-400 max-w-sm">
          Select a document from the sidebar to start a conversation.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-white dark:bg-zinc-950 transition-colors relative">
      {/* Header */}
      <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md sticky top-0 z-10">
         <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-500/10 rounded-lg">
               <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
               <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate max-w-[200px] sm:max-w-md">
                 {selectedDoc.fileName}
               </h2>
               <div className="flex items-center gap-1.5 mt-0.5">
                  <div className={`w-1.5 h-1.5 rounded-full ${
                    selectedDoc.status === 'completed' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 
                    selectedDoc.status === 'processing' ? 'bg-amber-500 animate-pulse' : 'bg-rose-500'
                  }`} />
                  <span className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase tracking-wider font-medium">
                    {selectedDoc.status === 'completed' ? 'Ready' : selectedDoc.status}
                  </span>
               </div>
            </div>
         </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-6">
        {messages.length === 0 ? (
          <div className="max-w-3xl mx-auto h-full flex flex-col items-center justify-center">
             <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => handleSuggestionClick(suggestion)}
                    className="p-4 text-left border border-zinc-200 dark:border-zinc-800 rounded-2xl bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:border-indigo-300 dark:hover:border-indigo-500 transition-all group"
                  >
                    <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">{suggestion}</p>
                    <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">Click to ask instantly</p>
                  </button>
                ))}
             </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-8 pb-12">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-4 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border ${
                   msg.role === 'user' 
                    ? 'bg-zinc-900 dark:bg-zinc-100 border-zinc-900 dark:border-zinc-100' 
                    : 'bg-indigo-50 dark:bg-indigo-500/10 border-indigo-100 dark:border-indigo-500/20'
                }`}>
                  {msg.role === "user" ? (
                    <User className="w-4 h-4 text-white dark:text-zinc-900" />
                  ) : (
                    <Bot className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  )}
                </div>
                <div className={`relative px-4 py-3 rounded-2xl max-w-[85%] text-sm shadow-sm transition-colors ${
                  msg.role === "user" 
                    ? "bg-indigo-600 text-white rounded-tr-none" 
                    : "bg-zinc-100 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 rounded-tl-none whitespace-pre-wrap"
                }`}>
                  {msg.content || (msg.role === "assistant" && <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />)}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Bar */}
      <div className="p-4 sm:p-6 bg-gradient-to-t from-white dark:from-zinc-950 via-white dark:via-zinc-950 to-transparent pt-10 sticky bottom-0">
        <div className="max-w-3xl mx-auto">
           {selectedDoc.status !== 'completed' && (
              <div className="flex items-center gap-2 mb-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 p-3 rounded-xl text-amber-600 dark:text-amber-400 text-xs">
                 <AlertCircle className="w-4 h-4" />
                 Processing in progress. Chat will be enabled once the document is ready.
              </div>
           )}
           <form 
              onSubmit={onChat} 
              className={`flex items-end gap-2 p-2 border border-zinc-200 dark:border-zinc-800 rounded-2xl bg-white dark:bg-zinc-900 shadow-lg focus-within:ring-2 focus-within:ring-indigo-500/50 transition-all ${
                selectedDoc.status !== 'completed' ? 'opacity-50 grayscale cursor-not-allowed' : ''
              }`}
            >
             <textarea 
               rows={query.split("\n").length > 3 ? 3 : query.split("\n").length || 1}
               disabled={selectedDoc.status !== "completed" || isChatting}
               value={query}
               onChange={(e) => setQuery(e.target.value)}
               onKeyDown={(e) => {
                 if (e.key === "Enter" && !e.shiftKey) {
                   e.preventDefault();
                   onChat(e);
                 }
               }}
               placeholder="Write your message..."
               className="flex-1 max-h-40 bg-transparent border-none focus:ring-0 resize-none py-3 px-4 text-sm text-zinc-700 dark:text-zinc-300 outline-none scrollbar-hide"
             />
             <button 
               type="submit" 
               disabled={!query.trim() || isChatting || selectedDoc.status !== "completed"}
               className="shrink-0 p-3 text-white bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 rounded-xl disabled:bg-zinc-200 dark:disabled:bg-zinc-800 disabled:text-zinc-400 transition-all h-11 w-11 flex items-center justify-center mb-0.5"
             >
               {isChatting ? <Loader2 className="w-5 h-5 animate-spin" /> : <SendHorizontal className="w-5 h-5" />}
             </button>
           </form>
           <p className="text-[10px] text-zinc-400 dark:text-zinc-500 text-center mt-3 uppercase tracking-tighter">Powered by Gemini & Qdrant</p>
        </div>
      </div>
    </div>
  );
}
