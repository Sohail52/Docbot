"use client";

import React, { useState, useEffect } from "react";
import { Sidebar } from "@/components/Sidebar";
import { ChatArea } from "@/components/ChatArea";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DocumentType, MessageType } from "@/lib/types";

export default function Home() {
  const [documents, setDocuments] = useState<DocumentType[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageType[]>([]);
  const [query, setQuery] = useState("");
  const [isChatting, setIsChatting] = useState(false);

  // Initial fetch and polling for processing docs
  useEffect(() => {
    fetchDocuments();
    const interval = setInterval(() => {
      setDocuments((currentDocs) => {
        if (currentDocs.some((d) => d.status === "processing")) {
          fetchDocuments();
        }
        return currentDocs;
      });
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  // Clear chat when doc changes
  useEffect(() => {
    setMessages([]);
    setQuery("");
  }, [selectedDocId]);

  const fetchDocuments = async () => {
    try {
      const res = await fetch("/api/documents");
      if (res.ok) {
        const data = await res.json();
        setDocuments(data);
      }
    } catch (e) {
      console.error("Failed to fetch documents", e);
    }
  };

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || !selectedDocId || isChatting) return;

    const userMessage = query.trim();
    setQuery("");
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setIsChatting(true);

    try {
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: userMessage, fileId: selectedDocId }),
      });

      if (!res.ok) {
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1].content = "I encountered an error while processing your request.";
          return updated;
        });
        return;
      }

      if (!res.body) return;

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let text = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1].content = text;
          return updated;
        });
      }
    } catch (err) {
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1].content = "Failed to communicate with the server.";
        return updated;
      });
    } finally {
      setIsChatting(false);
    }
  };

  const selectedDoc = documents.find((d) => d._id === selectedDocId) || null;

  return (
    <div className="flex h-screen w-full bg-white dark:bg-zinc-950 transition-colors">
      <Sidebar 
        documents={documents}
        selectedDocId={selectedDocId}
        onSelectDoc={setSelectedDocId}
        onUploadSuccess={(id) => setSelectedDocId(id)}
        fetchDocuments={fetchDocuments}
      />
      
      <main className="flex-1 flex flex-col min-w-0">
        <div className="absolute top-4 right-4 z-50">
           <ThemeToggle />
        </div>
        <ChatArea 
          messages={messages}
          query={query}
          setQuery={setQuery}
          onChat={handleChat}
          isChatting={isChatting}
          selectedDoc={selectedDoc}
        />
      </main>
    </div>
  );
}
