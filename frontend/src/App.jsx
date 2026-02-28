import { useState, useEffect, useRef } from "react";
import ChatWindow from "./chatWindow.jsx";
import SideBar from "./sideBar.jsx";
import ChatInput from "./chatInput.jsx";

const API = "http://localhost:8001";
// const API = "/api";

export default function App(){

  const [darkMode, setDarkMode] = useState(true);
  const [messages, setMessages]= useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [settings, setSettings] = useState({ initial_k: 6, final_k: 3 });
  const [totalChunks, setTotalChunks] = useState(0);
  const bottomRef = useRef(null);


  //Fetch existing documents on load
  useEffect(()=>{
    fetch(`${API}/documents`)
    .then((r)=>r.json())
    .then((data)=>{
      setFiles(data.files ?? []);
        setTotalChunks(data.total_chunks ?? 0);
    })
    .catch(() =>{})
  },[]);

  //auto-scroll to bottom on new messages
  useEffect(()=>{
    bottomRef.current?.scrollIntoView({behavior: "smooth"});

  },[messages]);

  //- upload handler
  const handleUpload = async (file) =>{
    setUploading(true);
    const formData  = new FormData();
    formData.append("file",file);

    try{
      const res = await fetch(`${API}/upload`, 
        {method: "POST", body: formData});
      const data = await res.json();

      if(!res.ok) throw new Error(data.detail || "Upload failed");
      setFiles((prev)=>[...new Set([...prev , data.filename])])
      setTotalChunks((prev)=> prev + data.chunks_added);

      //show message in chat
      setMessages((prev)=>[
        ...prev,
        {
          id: Date.now(),
        role: "system",
        content: `Ingested "${data.filename}" -${data.chunks_added} chunks added.`
             }
      ]) 
    }
    catch(err){
      setMessages((prev)=>[
        ...prev,
        {id : Date.now(), role: "system", content: `Failed to upload document. Please try again. ${err.message}`}
      ]);
    }
    finally{
      setUploading(false);
    }
  }

  //chat handler
  const handleSend = async (question) =>{
    if (!question.trim() || loading) return;

    //optimistically add user message
    const userMsg = { id: Date.now(), role: "user", content: question };
    setMessages((prev)=> [...prev, userMsg]);
    setLoading(true);

    try{
      const res = await fetch(`${API}/chat`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ question, 
          initial_k: settings.initial_k,
          final_k: settings.final_k
         }),
      });
      const data = await res.json();

      if(!res.ok) throw new Error(data.detail || "Chat failed");

      setMessages((prev)=>[
        ...prev,
        {
          id: Date.now() + 1,
          role: "ai",
          content: data.answer,
          sources: data.sources,
        }
      ]);
    }
    catch(err){
      setMessages((prev)=>[
        ...prev,
        {id : Date.now() +1 , role: "system", content: `Failed to get response. Please try again. ${err.message}`}
      ]);
    } finally{
      setLoading(false);
    }
  }

  //clear chat handler
  const handleClear = async () =>{
    await fetch(`${API}/clear`, {method: "DELETE"});
    setMessages([]);
  }





return (
  <div className={darkMode ? "dark" : ""}>
      <div className="flex h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 transition-colors duration-300">

        {/* Sidebar */}
        <SideBar
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode(!darkMode)}
          files={files}
          totalChunks={totalChunks}
          uploading={uploading}
          onUpload={handleUpload}
          settings={settings}
          onSettingsChange={setSettings}
          onClearChat={handleClear}
        />

        {/* Main chat area */}
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm">
            <h1 className="text-xl font-bold text-indigo-600 dark:text-indigo-400">
              🧠 RAG Assistant
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Level 4 — Hybrid Search · Reranking · Multi-turn Memory9
            </p>
          </div>

          {/* Chat messages */}
          <ChatWindow messages={messages} loading={loading} />
          <div ref={bottomRef} />

          {/* Input bar */}
          <ChatInput onSend={handleSend} loading={loading} disabled={(files ?? []).length === 0} />
        </div>
      </div>
    </div>
  


);

}