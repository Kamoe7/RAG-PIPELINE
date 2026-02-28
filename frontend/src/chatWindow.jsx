import { useState } from "react";   

function SourceCard({ source , index}){
    return (
        <div  className="bg-gray-100 dark:bg-gray-800 rounded-lg p-3 text-xs space-y-1 border border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-2">
                <span className="bg-indigo-500 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                    Source {index}
                </span>
                <span className="font-semibold text-gray-700 dark:text-gray-200 truncate">
                    {source.filename}
                </span>
                <span className="ml-auto text-gray-400">score: {source.rerank_score}</span>

            </div>
            <p className="text-gray-500 dark:text-gray-400 italic">{source.preview}</p>
        </div>
    );
}

function Message({msg}) {
    const [showSources, setShowSources] = useState(false);

    if(msg.role === 'system') {
        return (
            <div className="text-center text-xs text-gray-400 dark:text-gray-500 py-1 italic">
                {msg.content}
            </div>
        );
    }

    if (msg.role === 'user') {
        return (
            <div  className="flex justify-end">
                <div className="max-w-[75%] bg-indigo-500 text-white rounded-2xl rounded-tr-sm px-4 py-3 shadow">
                    <p className="text-sm leading-relaxed">{msg.content}</p>
                </div>
            </div>

        )}


        //AI message
    return (
        <div className="flex justify-start">
            <div className="max-w-[80%] space-y-2">
                <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl rounded-tl-sm px-4 py-3 shadow">
                    <div className="flex items-center gap-2 mb-2">
                        <span className="text-lg">🤖</span>
                        <span className="text-xs font-semibold text-indigo-500 dark:text-indigo-400">AI Assistant</span>
                    </div>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                </div>

                {/*source toggle */}
                {msg.sources && (msg.sources ?? []).length >0 &&(
                    <div>
                        <button
                            onClick={() =>setShowSources(!showSources)}
                            className="text-xs text-indigo-500 dark:text-indigo-400 hover:underline flex items-center gap-1">
                                {showSources ? "Hide Sources" : "Show Sources"} {showSources ? "▲" : "▼"} sources ({msg.sources.length})
                                </button>
                                {showSources && (
                                    <div className="mt-2 space-y-2">
                                        {msg.sources.map((src,i)=>(
                                            <SourceCard key={i} source={src} index={i+1} /> 
                                        ))}
                                        
                                    </div>
                                )}

                    </div>
                )}




            </div>
        </div>

    )

}

function TypingIndicator() {
    return (
        <div className="flex justify-start">
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl rounded-tl-sm px-4  py-3 shadow">
                <div className="flex items-center gap-2">
                    <span className="text-lg">🤖</span>
                    <div className="flex gap-1">
                        {[0, 1, 2].map((i)=>(
                            <span 
                                key={i}
                                className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"
                                style={{ animationDelay: `${i * 0.15}s`}}
                                />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default function ChatWindow({messages, loading}) {
    if ((messages ?? []).length === 0 && !loading) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-gray-400 dark:text-gray-600">
                <div className="text-6xl mb-4">BBBBB</div>
                    <h2 className="text-xl font-semibold mb-2 text-gray-500 dark:text-gray-400">
                        Upload a document to get started   
                    </h2>      
                    <p className="text-sm max-w-sm">
                        Drop a PDF or TXT file to begin chatting with it.</p>     
                </div>
        );
    }

    return (
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            {(messages ?? []).map((msg)=>(
                <Message key={msg.id} msg={msg} />
            ))}
            {loading && <TypingIndicator />}
        </div>
    )

}