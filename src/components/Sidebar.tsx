"use client";

import React, { useRef, useState } from "react";
import { Upload, FileText, CheckCircle2, XCircle, Loader2, Bot, Trash2 } from "lucide-react";
import { DocumentType } from "@/lib/types";

interface SidebarProps {
  documents: DocumentType[];
  selectedDocId: string | null;
  onSelectDoc: (id: string) => void;
  onUploadSuccess: (id: string) => void;
  fetchDocuments: () => void;
}

export function Sidebar({ documents, selectedDocId, onSelectDoc, onUploadSuccess, fetchDocuments }: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleFileUpload = async (file: File) => {
    if (file.type !== "application/pdf") {
      alert("Only PDF files are allowed!");
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        await fetchDocuments();
        onUploadSuccess(data.documentId);
      } else {
        const err = await res.json();
        alert("Upload failed: " + err.error);
      }
    } catch (error) {
      alert("Upload failed due to network error.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this document?")) return;
    
    setDeletingId(id);
    try {
      await fetch(`/api/documents/${id}`, { method: "DELETE" });
      if (selectedDocId === id) {
        onSelectDoc(""); // Clear selection
      }
      fetchDocuments();
    } catch (err) {
      alert("Failed to delete document.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="w-80 bg-zinc-50 dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 flex flex-col h-full flex-shrink-0 transition-colors">
      <div className="p-5 border-b border-zinc-200 dark:border-zinc-800">
        <h1 className="text-xl font-bold flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
          <Bot className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
          DocBot
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Smarter AI Document Analysis</p>
      </div>

      <div className="p-4 flex-1 overflow-y-auto">
        <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3">
          Your Documents
        </h2>
        
        <div className="space-y-2">
          {documents.length === 0 && (
            <div className="text-center p-6 bg-zinc-100/50 dark:bg-zinc-800/20 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700">
               <p className="text-sm text-zinc-500 dark:text-zinc-400">Upload your first PDF to start chatting</p>
            </div>
          )}
          {documents.map((doc) => (
            <button 
              key={doc._id}
              onClick={() => onSelectDoc(doc._id)}
              className={`group w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                selectedDocId === doc._id 
                  ? "border-indigo-500/50 bg-indigo-50 dark:bg-indigo-500/10 dark:border-indigo-500/30 shadow-sm" 
                  : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:border-zinc-300 dark:hover:border-zinc-700 hover:shadow-sm"
              }`}
            >
              <div className="flex items-center gap-3 overflow-hidden flex-1">
                 <div className={`p-2 rounded-lg shrink-0 ${
                   selectedDocId === doc._id 
                    ? "bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-400" 
                    : "bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400"
                 }`}>
                    <FileText className="w-4 h-4" />
                 </div>
                 <div className="truncate pr-2">
                    <p className={`text-sm font-medium truncate ${
                        selectedDocId === doc._id ? "text-indigo-900 dark:text-indigo-300" : "text-zinc-700 dark:text-zinc-300"
                    }`}>
                      {doc.fileName}
                    </p>
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                       {new Date(doc.createdAt).toLocaleDateString()}
                    </p>
                 </div>
              </div>
              <div className="shrink-0 flex items-center gap-2 pl-2">
                 {/* Status Icons */}
                 {doc.status === "completed" && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                 {doc.status === "processing" && <Loader2 className="w-4 h-4 text-amber-500 animate-spin" />}
                 {doc.status === "failed" && <XCircle className="w-4 h-4 text-rose-500" />}
                 
                 {/* Delete Icon */}
                 {deletingId === doc._id ? (
                    <Loader2 className="w-4 h-4 text-zinc-400 animate-spin ml-1" />
                 ) : (
                    <Trash2 
                       className="w-4 h-4 text-zinc-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity ml-1 z-10" 
                       onClick={(e) => handleDelete(e, doc._id)}
                    />
                 )}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
        <input 
          type="file" 
          accept="application/pdf"
          className="hidden" 
          ref={fileInputRef}
          onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
        />
        
        <div 
           onDragOver={handleDragOver}
           onDragLeave={handleDragLeave}
           onDrop={handleDrop}
           onClick={() => fileInputRef.current?.click()}
           className={`w-full cursor-pointer flex flex-col items-center justify-center gap-2 py-6 px-4 rounded-xl border-2 border-dashed transition-all ${
              isDragging 
                 ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10" 
                 : "border-zinc-300 dark:border-zinc-700 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
           }`}
        >
          {isUploading ? (
             <><Loader2 className="w-6 h-6 animate-spin text-indigo-500" /><span className="text-sm font-medium text-zinc-600 dark:text-zinc-300">Processing upload...</span></>
          ) : (
             <><Upload className="w-6 h-6 text-zinc-400 dark:text-zinc-500" /><span className="text-sm font-medium text-zinc-600 dark:text-zinc-300">Click or drag PDF here</span></>
          )}
        </div>
      </div>
    </div>
  );
}
