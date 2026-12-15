import React, { useEffect, useRef, useState } from "react";
import { Bot, Check, Mic, PlusCircle, Send, Sparkles, Square, X } from "lucide-react";
import { aiApi, tasksApi } from "../api/client";
import { useAuth } from "../context/AuthContext";

const SAMPLE_PROMPTS = [
  "Remind me to complete my assignment tomorrow",
  "Schedule a meeting at 5 PM tomorrow for project review",
  "Create a task for my project submission next Monday",
  "Show my pending tasks",
  "What should I complete today?",
  "kal shaam 6 baje gym jaana hai",
];

const INITIAL_MSG = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I am your LifeOS AI Assistant. Tell me what you want to schedule, ask what is pending, or speak in English or Hindi. I will always ask before making changes.",
};

export default function AssistantPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([INITIAL_MSG]);
  const [conversationId, setConversationId] = useState(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    aiApi
      .conversations()
      .then((list) => {
        if (list.length > 0 && list[0].messages?.length) {
          setConversationId(list[0].id);
          setMessages(list[0].messages);
        }
      })
      .catch(() => {});
  }, []);

  const startNewChat = () => {
    setConversationId(null);
    setMessages([INITIAL_MSG]);
    setVoiceNotice("");
  };

  const sendMessage = async (textOverride) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;
    setInput("");
    setVoiceNotice("");
    setSending(true);

    const tempUserMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      content,
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const res = await aiApi.chat({
        message: content,
        conversation_id: conversationId,
        language: "auto",
        auto_confirm: false,
      });
      setConversationId(res.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          id: res.message_id,
          role: "assistant",
          content: res.reply,
          intent: res.intent,
          requires_confirmation: res.requires_confirmation,
          extracted_task: res.extracted_task,
          pending_tasks: res.pending_tasks,
          confirmed: Boolean(res.created_task),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Unable to reach LifeOS AI backend right now. Please try again.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleConfirm = async (msg, confirm) => {
    try {
      if (msg.is_voice_extraction) {
        let reply = "Cancelled voice task.";
        if (confirm && msg.extracted_task) {
          const ex = msg.extracted_task;
          const created = await tasksApi.create({
            title: ex.title,
            description: ex.description,
            priority: ex.priority,
            category: ex.category,
            due_date: ex.due_date,
            due_time: ex.due_time,
            estimated_minutes: ex.estimated_minutes,
            source: "voice",
          });
          reply = `Confirmed and saved voice task: '${created.title}'.`;
        }
        setMessages((prev) =>
          prev
            .map((m) =>
              m.id === msg.id ? { ...m, requires_confirmation: false, confirmed: confirm } : m
            )
            .concat({ id: `conf-${Date.now()}`, role: "assistant", content: reply })
        );
        return;
      }

      const res = await aiApi.confirm({ message_id: msg.id, confirm });
      setMessages((prev) =>
        prev
          .map((m) =>
            m.id === msg.id
              ? { ...m, requires_confirmation: false, confirmed: confirm }
              : m
          )
          .concat({ id: `conf-${Date.now()}`, role: "assistant", content: res.reply })
      );
    } catch {
      setVoiceNotice("Could not confirm action right now. Please try again.");
    }
  };

  const handleVoice = async () => {
    setVoiceNotice("");
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      const rec = new SpeechRec();
      rec.lang = user?.preferred_language === "hi" ? "hi-IN" : "en-US";
      rec.onstart = () => setListening(true);
      rec.onend = () => setListening(false);
      rec.onerror = () => {
        setListening(false);
        setVoiceNotice("Speech recognition could not capture audio.");
      };
      rec.onresult = (e) => setInput(e.results[0][0].transcript);
      rec.start();
      return;
    }

    if (mediaRecorderRef.current && listening) {
      mediaRecorderRef.current.stop();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceNotice("Microphone recording is unavailable in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setListening(false);
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        try {
          const voiceRes = await aiApi.voiceToTask(blob, input.trim(), "auto");
          const ex = voiceRes.extraction?.extracted_task;
          if (voiceRes.transcript) {
            setMessages((prev) => [
              ...prev,
              { id: `vu-${Date.now()}`, role: "user", content: voiceRes.transcript },
            ]);
          }
          if (ex) {
            setMessages((prev) => [
              ...prev,
              {
                id: `va-${Date.now()}`,
                role: "assistant",
                content: `Voice understood (${voiceRes.extraction.language_detected.toUpperCase()}): ${ex.title}`,
                requires_confirmation: true,
                extracted_task: ex,
                is_voice_extraction: true,
              },
            ]);
          } else {
            setVoiceNotice(
              voiceRes.extraction?.clarification_question ||
                "Audio captured. Type your command if speech-to-text returned empty."
            );
          }
        } catch {
          setVoiceNotice("Could not process audio upload.");
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setListening(true);
      setVoiceNotice("Recording audio... click Stop when finished.");
    } catch {
      setVoiceNotice("Microphone permission denied.");
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Bot className="h-6 w-6 text-indigo-400" /> AI Personal Assistant
          </h1>
          <p className="text-sm text-slate-400">
            Bilingual (English + Hindi) NLU with structured extraction and confirmation
          </p>
        </div>
        <button onClick={startNewChat} className="btn-secondary text-xs">
          <PlusCircle className="h-4 w-4" /> New Chat
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {SAMPLE_PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => sendMessage(p)}
            className="rounded-full border border-slate-700 bg-obsidian-800 px-3 py-1.5 text-xs text-slate-300 hover:border-indigo-500/50 hover:text-white transition"
          >
            {p}
          </button>
        ))}
      </div>

      {voiceNotice && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2 text-xs text-cyan-200">
          {voiceNotice}
        </div>
      )}

      <div className="glass-card p-5 space-y-4 min-h-[420px] max-h-[560px] overflow-y-auto">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-2 ${
                msg.role === "user"
                  ? "bg-indigo-600 text-white"
                  : "bg-obsidian-900/90 border border-slate-800 text-slate-100"
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>

              {msg.pending_tasks?.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {msg.pending_tasks.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-lg bg-obsidian-800 px-3 py-2 text-xs flex justify-between"
                    >
                      <span>{t.title}</span>
                      <span className="text-indigo-300 capitalize">{t.priority}</span>
                    </div>
                  ))}
                </div>
              )}

              {msg.requires_confirmation && msg.extracted_task && (
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 text-indigo-300 font-semibold">
                    <Sparkles className="h-3.5 w-3.5" /> Confirm Extracted Task
                  </div>
                  <p className="text-slate-200 font-medium">
                    {msg.extracted_task.title}
                  </p>
                  <p className="text-slate-400">
                    Due: {msg.extracted_task.due_date || "Flexible"}{" "}
                    {msg.extracted_task.due_time || ""} • Priority:{" "}
                    {msg.extracted_task.priority}
                  </p>
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => handleConfirm(msg, true)}
                      className="btn-primary text-xs py-1.5 px-3"
                    >
                      <Check className="h-3.5 w-3.5" /> Confirm & Save
                    </button>
                    <button
                      onClick={() => handleConfirm(msg, false)}
                      className="btn-secondary text-xs py-1.5 px-3"
                    >
                      <X className="h-3.5 w-3.5" /> Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type or speak a command in English or Hindi..."
          className="input-dark flex-1"
        />
        <button
          type="button"
          onClick={handleVoice}
          aria-label={listening ? "Stop recording" : "Start voice input"}
          className={`btn-secondary ${listening ? "border-rose-500 text-rose-400" : ""}`}
        >
          {listening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <button type="submit" disabled={sending} className="btn-primary">
          <Send className="h-4 w-4" /> Send
        </button>
      </form>
    </div>
  );
}
