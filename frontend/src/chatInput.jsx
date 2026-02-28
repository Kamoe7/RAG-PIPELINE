import { useState } from "react";

export default function ChatInput({ onSend, loading, disabled }) {
  const [input, setInput] = useState("");

  const handleSubmit = () => {
    if (!input.trim() || loading || disabled) return;
    onSend(input.trim());
    setInput("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
      {disabled && (
        <p className="text-xs text-center text-amber-500 mb-2">
          ⚠️ Upload at least one document before asking questions.
        </p>
      )}
      <div className="flex items-end gap-3">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled || loading}
          placeholder={disabled ? "Upload a document first..." : "Ask a question about your documents..."}
          rows={1}
          className="flex-1 resize-none rounded-xl border border-gray-300 dark:border-gray-700
                     bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100
                     px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500
                     disabled:opacity-50 transition-colors"
          style={{ maxHeight: "120px" }}
        />
        <button
          onClick={handleSubmit}
          disabled={!input.trim() || loading || disabled}
          className="shrink-0 bg-indigo-500 hover:bg-indigo-600 disabled:bg-gray-300
                     dark:disabled:bg-gray-700 text-white rounded-xl px-5 py-3 text-sm
                     font-semibold transition-colors disabled:cursor-not-allowed"
        >
          {loading ? "..." : "Send"}
        </button>
      </div>
      <p className="text-[10px] text-gray-400 mt-1 text-right">
        Press Enter to send · Shift+Enter for new line
      </p>
    </div>
  );
}