import { useState } from "react";
import "./App.css"; 

const DICT = {
  apple:     { definition: "A round fruit that grows on trees.", type: "noun", example: "I ate an apple for breakfast." },
  beautiful: { definition: "Pleasing the senses or mind aesthetically.", type: "adjective", example: "The sunset was beautiful." },
  run:       { definition: "Move at a speed faster than a walk.", type: "verb", example: "She likes to run every morning." },
  book:      { definition: "A written or printed work consisting of pages.", type: "noun", example: "He read the whole book in one day." },
  happy:     { definition: "Feeling or showing pleasure or contentment.", type: "adjective", example: "The children were happy at the party." },
  water:     { definition: "A colorless, transparent, odorless liquid.", type: "noun", example: "Please drink more water." },
  language:  { definition: "A system of communication used by a community.", type: "noun", example: "She speaks three languages fluently." },
};

const TARGETS = [
  { code: "fa", label: "فارسی — Persian", placeholder: "در حال ترجمه...", tts: "fa" },
  { code: "ps", label: "پښتو — Pashto",   placeholder: "ژباړه روانه ده...", tts: "ps" },
  { code: "ar", label: "عربي — Arabic",   placeholder: "جاري الترجمة...",   tts: "ar" },
];

const speakEnglish = (text) => {
  if (!text?.trim()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US"; u.rate = 0.9;
  speechSynthesis.speak(u);
};

let _audio = null;
/*
const speakForeign = (text, lang) => {
  if (!text?.trim() || text.startsWith("[")) return;
  if (_audio) { _audio.pause(); _audio = null; }
  speechSynthesis.cancel();
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${lang}&client=tw-ob&q=${encodeURIComponent(text)}`;
  _audio = new Audio(url);
  _audio.play().catch(() => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    speechSynthesis.speak(u);
  });
};
*/
const speakForeign = (text, lang) => {
  if (!text?.trim() || text.startsWith("[")) return;
  speechSynthesis.cancel();
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang,'fa','ps','ar'; 
    u.rate = 0.9;
    speechSynthesis.speak(u);
  } catch {
    console.warn("Speech synthesis not supported for", lang);
  }
};

const canSpeak = (text, placeholder) =>
  !!(text?.trim() && !text.startsWith("[") && text !== placeholder);

export default function App() {
  const [word, setWord]             = useState("");
  const [dictResult, setDictResult] = useState(null);
  const [notFound, setNotFound]     = useState(false);

  const [enText, setEnText]             = useState("");
  const [translated, setTranslated]     = useState({ fa: "", ps: "", ar: "" });
  const [transLoading, setTransLoading] = useState(false);
  const [transStatus, setTransStatus]   = useState("Type English and click Translate");

  const [chat, setChat]               = useState([{ role: "assistant", text: "Hi! Ask me anything about words, translations, or language." }]);
  const [message, setMessage]         = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const [tab, setTab] = useState("dictionary");

  const lookupWord = () => {
    const w = word.trim().toLowerCase();
    if (!w) return;
    const res = DICT[w];
    if (res) { setDictResult({ word: w, ...res }); setNotFound(false); }
    else     { setDictResult(null); setNotFound(true); }
  };

  const doTranslate = async () => {
    if (!enText.trim()) return;
    setTransLoading(true);
    setTransStatus("🔄 Translating...");
    setTranslated({ fa: "در حال ترجمه...", ps: "ژباړه روانه ده...", ar: "جاري الترجمة..." });
    try {
      const results = await Promise.all(
        TARGETS.map(async (t) => {
          const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(enText.trim())}&langpair=en|${t.code}&de=demo@translator.local`;
          const res  = await fetch(url);
          const data = await res.json();
          return { code: t.code, text: data?.responseData?.translatedText || "[No translation]" };
        })
      );
      const next = {};
      results.forEach(r => { next[r.code] = r.text; });
      setTranslated(next);
      setTransStatus("Done! Click 🎧 under any language to hear it.");
    } catch {
      setTranslated({ fa: "[Error]", ps: "[Error]", ar: "[Error]" });
      setTransStatus("Translation failed. Check your connection.");
    }
    setTransLoading(false);
  };

 const sendMessage = async () => {
  if (!message.trim() || chatLoading) return;
  const userMsg = { role: "user", text: message };
  const newChat = [...chat, userMsg];
  setChat([...newChat, { role: "assistant", text: "..." }]);
  setMessage("");
  setChatLoading(true);
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${YOUR_OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a helpful language assistant for a dictionary and translator app. Help users with word meanings, translations, grammar, and language questions. Be concise and clear. Detect the language the user writes in and always reply in that same language."
          },
          ...newChat.map(c => ({
            role: c.role === "assistant" ? "assistant" : "user",
            content: c.text
          }))
        ],
      }),
    });
    const data = await res.json();
    const reply = data.choices?.[0]?.message?.content || "Sorry, I could not respond.";
    setChat([...newChat, { role: "assistant", text: reply }]);
  } catch {
    setChat([...newChat, { role: "assistant", text: "Connection error. Please try again." }]);
  }
  setChatLoading(false);
};

  return (
    <div className="app">
      <h1>Ultimate Dictionary & Translator</h1>

      <div className="tabs">
        {["dictionary", "translator", "chat"].map(t => (
          <button key={t} className={`tab${tab === t ? " active" : ""}`} onClick={() => setTab(t)}>
            {t === "dictionary" ? "📚 Dictionary" : t === "translator" ? "🌍 Translator" : "🧠 AI Assistant"}
          </button>
        ))}
      </div>

      {/* Dictionary */}
      {tab === "dictionary" && (
        <div className="section">
          <h2>Offline Dictionary</h2>
          <div className="flex-row">
            <input
              className="input-base"
              value={word}
              onChange={e => setWord(e.target.value)}
              onKeyDown={e => e.key === "Enter" && lookupWord()}
              placeholder="Enter a word..."
            />
            <button className="btn" onClick={lookupWord}>Search</button>
          </div>
          <div className="result-box">
            {dictResult ? (
              <>
                <div className="flex-row" style={{ justifyContent: "space-between" }}>
                  <div>
                    <span className="dict-word">{dictResult.word}</span>
                    <span className="dict-type">{dictResult.type}</span>
                  </div>
                  <button
                    className="btn btn-outline small"
                    onClick={() => speakEnglish(`${dictResult.word}. ${dictResult.definition} Example: ${dictResult.example}`)}
                  >🎧 Speak</button>
                </div>
                <div className="dict-definition">{dictResult.definition}</div>
                <div className="dict-example">{dictResult.example}</div>
              </>
            ) : notFound ? (
              <span className="not-found">Word not found. Try: apple, beautiful, run, book, happy, water, language</span>
            ) : (
              <span className="not-found">Type a word and press Search</span>
            )}
          </div>
        </div>
      )}

      {/* Translator */}
      {tab === "translator" && (
        <div className="section">
          <h2>English → Persian, Pashto & Arabic</h2>
          <div className="translator-grid">
            <div className="box-wrap">
              <span className="box-label">English</span>
              <textarea value={enText} onChange={e => setEnText(e.target.value)} placeholder="Type English here..." />
              <button className="speak-btn" onClick={() => speakEnglish(enText)} disabled={!enText.trim()}>🎧 Speak English</button>
            </div>
            {TARGETS.map(t => (
              <div key={t.code} className="box-wrap">
                <span className="box-label">{t.label}</span>
                <textarea className="rtl" value={translated[t.code]} readOnly />
                <button
                  className="speak-btn"
                  onClick={() => speakForeign(translated[t.code], t.tts)}
                  disabled={!canSpeak(translated[t.code], t.placeholder)}
                >
                  🎧 Speak {t.label.split("—")[1]?.trim()}
                </button>
              </div>
            ))}
          </div>
          <div style={{ textAlign: "center", marginTop: 16 }}>
            <button className="btn" onClick={doTranslate} disabled={transLoading}>
              {transLoading ? "Translating..." : "Translate"}
            </button>
          </div>
          <div className="status">{transStatus}</div>
        </div>
      )}

      {/* AI Chat */}
      {tab === "chat" && (
        <div className="section">
          <h2>AI Assistant</h2>
          <div className="chat-log">
            {chat.map((c, i) => (
              <div key={i} className={`msg ${c.role}`}>{c.text}</div>
            ))}
          </div>
          <div className="flex-row">
            <input
              className="input-base"
              value={message}
              onChange={e => setMessage(e.target.value)}
              onKeyDown={e => e.key === "Enter" && sendMessage()}
              placeholder="Ask anything..."
            />
            <button className="btn" onClick={sendMessage} disabled={chatLoading}>{chatLoading ? "..." : "Send"}</button>
          </div>
        </div>
      )}
    </div>
  );
}