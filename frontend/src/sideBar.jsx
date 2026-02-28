import {  useRef } from "react";

export default function SideBar({
     darkMode, onToggleTheme,
  files, totalChunks,
  uploading, onUpload,
  settings, onSettingsChange,
  onClearChat,
}) {
    const fileInputRef = useRef(null);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) onUpload(file);
        e.target.value = ""; // Reset file input
};

    const handleDrop = (e) =>{
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file) onUpload(file);
    };

    return (
        <aside className="w-72 flex flex-col bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 p-4 gap-4 overflow-y-auto">
             
             {/* title _ theme toggle */}
            <div className="flex items-center justify-between">
                <span className="font-bold text-lg text-indigo-600 dark:text-indigo-400">
                    Settings
                </span>
                <button
                    onClick={onToggleTheme}
                    className="text-xl hover:scale-110 transition-transform"
                    title="Toggle theme"
                >
                    {darkMode ? "Light Mode" : "Dark Mode"}
                </button>
            </div>

            <hr  className="border-gray-200 dark:border-gary-700"/>

            {/* file upload */}
            <div>
                <p className="text-sm font-semibold mb-2 text-gray-700 dark:text-gray-300">
                📂 Upload Documents
                </p>
                <p className="text-xs text-gray-400 mb-2">Supported: .txt, .pdf</p>

                {/*Drop Zone*/}
                <div onDrop={handleDrop}
                    onDragOver={(e)=>e.preventDefault()}
                    onClick={()=>fileInputRef.current.click()}
                    className="border-2 border-dashed border-indigo-400 dark:border-indigo-600 rounded-lg p-4 text-center cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-950 transition-colors"
                    >
                        {uploading ? (
                            <p className="text-sm text-indigo-500 animate-pulse">Ingesting ....</p>
                        ):(
                            <>
                            <p className="text-2xl mb-1">📁</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                Click or darg & drop
                            </p>
                            </>
                        )}
                    </div>

                    <input
                        ref={fileInputRef}
            
                        type="file"
                        accept=".txt,.pdf"
                        onChange={handleFileChange}
                        className="hidden"
                    />

            </div>

            {/* Ingested Files */}
            {(files ?? []).length > 0 && (
                <div>
                    <p className="text-sm font-semibold mb-1 text-gray-700 dark:text-gray-300">
                        Ingested Files ({files.length})
                
                    <span className="ml-2 text-xs bg-indigo-100 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-300 px-2 py-0.5 rounded-full">
                        {totalChunks} chunks
                    </span>
                        </p>
                        <ul className="space-y-1">
                            {(files ?? [].map((f)=>(

                                <li 
                                    key={f}
                                    className="text-xs bg-gray-100 dark:bg-gray-800 rounded px-2 py-1 truncate text-gray-600 dark:text-gray-300"
                                    title={f}>
                                        {f}
                                    </li>
                                
                            )))}
                        </ul>
                </div>
                )}

                <hr className="border-gray-200 dark:border-gray-700"/>

                {/*retrieval settings*/}
                <div>
                    <p className="text-sm font-semibold mb-3 text-gray-700 dark:text-gray-300">
                        Retrieval Settings
                    </p>

                    <label className="text-xs text-gray-500 dark:text-gray-400">
                        Candidates to retrieve: <strong>{settings.initial_k}</strong>
                    </label>
                    <input
                        type="range"
                        min={4}
                        max={12}
                        value={settings.initial_k}
                        onChange={(e)=>onSettingsChange({...settings, initial_k: Number(e.target.value)})}
                        className="w-full accent-indigo-500 mb-3"
                    />

                    <label className="text-xs text-gray-500 dark:text-gray-400">
                        Chunks after reranking: <strong>{settings.final_k}</strong>
                    </label>

                    <input
                        type="range"
                        min={1}
                        max={6}
                        value={settings.final_k}
                        onChange={(e)=>onSettingsChange({...settings, final_k: Number(e.target.value)})}
                        className="w-full accent-indigo-500"
                    />

                    <hr className="my-4 border-gray-200 dark:border-gray-700"/>

                {/*clear chat history*/}

                <button
                    onClick={onClearChat}
                    className="w-full py-2 rounded-lg bg-red-50 dark:bg-red-950 text-red-500 dark:text-red-400 text-sm font-medium hover:bg-red-100 dark:hover:bg-red-900 transition-colors"
                >
                    Clear Chat History
                </button>

                {/*status*/}
                <div className="mt-auto text-xs text-gray-400 dark:text-gray-600 space-y-1">
                    <p>Backend: <span className="text-green-500">localhost:8000</span></p>
                    <p>LLM: <span className="text-green-500">llama3.2:3b</span></p>
                    <p>Embeddings: <span className="text-green-500">nomic-embed-text</span></p>
                </div>



                </div>



        </aside>
    )

}