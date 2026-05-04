import { useEffect, useRef, useState } from 'react'
import {
  MessagesSquare,
  X,
  Send,
  Sparkles,
  Loader2,
  Bot,
  User,
} from 'lucide-react'
import { api } from '../api/client'

const SUGGESTIONS = [
  '¿Cuál es la mejor inversión a 10 años vista?',
  '¿Qué barrio prioriza el sistema y por qué?',
  'Compara las dos primeras propuestas en términos de equidad',
  '¿Qué ahorro sanitario consigo si invierto 500.000 €?',
]

export default function Chatbot() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const scrollRef = useRef(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, loading])

  const send = async (text) => {
    const content = (text ?? input).trim()
    if (!content || loading) return
    setInput('')
    setError(null)
    const newMessages = [...messages, { role: 'user', content }]
    setMessages(newMessages)
    setLoading(true)
    try {
      const r = await api.chat(newMessages)
      setMessages([...newMessages, { role: 'assistant', content: r.answer }])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  return (
    <>
      {/* Botón flotante */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-[1000] flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-accent text-ink-950 shadow-lg hover:bg-accent-soft transition-colors text-[12px] font-medium"
          title="Asistente del Observatorio"
        >
          <Sparkles className="w-4 h-4" strokeWidth={2} />
          Asistente
        </button>
      )}

      {/* Panel */}
      {open && (
        <div className="fixed bottom-6 right-6 z-[1000] w-[380px] max-w-[calc(100vw-3rem)] h-[560px] max-h-[calc(100vh-6rem)] bg-ink-900 border border-ink-700 rounded-sm shadow-2xl flex flex-col overflow-hidden">
          <header className="flex items-center gap-2 px-4 py-2.5 border-b border-ink-700 bg-ink-900">
            <div className="w-7 h-7 rounded-sm bg-accent/15 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-accent-soft" strokeWidth={1.7} />
            </div>
            <div className="flex-1 leading-tight">
              <div className="text-[11px] uppercase tracking-institutional text-ink-300">
                Asistente · Observatorio
              </div>
              <div className="text-[10px] text-ink-400">
                Razona sobre los datos del panel
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="text-ink-300 hover:text-ink-100"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" strokeWidth={1.8} />
            </button>
          </header>

          <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
            {messages.length === 0 && !loading && (
              <Welcome onPick={(s) => send(s)} />
            )}
            {messages.map((m, i) => (
              <Bubble key={i} role={m.role} content={m.content} />
            ))}
            {loading && (
              <div className="flex items-start gap-2 text-[11px] text-ink-300">
                <div className="w-6 h-6 rounded-sm bg-ink-700 flex items-center justify-center shrink-0">
                  <Bot className="w-3 h-3 text-ink-200" strokeWidth={1.7} />
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.7} />
                  Pensando…
                </div>
              </div>
            )}
            {error && (
              <div className="text-[11px] text-risk-high border border-risk-high/30 bg-risk-high/10 rounded-sm px-2 py-1.5">
                {error}
                {error.includes('503') && (
                  <div className="text-[10px] text-ink-300 mt-1">
                    Edita <code className="text-ink-100">app/backend/.env</code> con tu API key.
                  </div>
                )}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              send()
            }}
            className="border-t border-ink-700 p-2.5 flex items-end gap-2"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKey}
              placeholder="Pregunta sobre las propuestas o la inversión…"
              rows={1}
              className="flex-1 bg-ink-800 border border-ink-700 rounded-sm px-2.5 py-1.5 text-[12px] text-ink-100 placeholder:text-ink-500 resize-none focus:outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="px-2.5 py-1.5 rounded-sm bg-accent text-ink-950 hover:bg-accent-soft disabled:bg-ink-700 disabled:text-ink-500"
            >
              <Send className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          </form>
        </div>
      )}
    </>
  )
}

function Welcome({ onPick }) {
  return (
    <div className="space-y-2.5">
      <div className="text-[11.5px] text-ink-200 leading-relaxed">
        Soy un asistente conectado al Observatorio. Tengo acceso en tiempo real a los KPIs municipales,
        las cinco propuestas óptimas pre-calculadas y los cálculos de inversión a 5, 10 y 20 años.
      </div>
      <div className="text-[10px] uppercase tracking-institutional text-ink-400 pt-1">
        Sugerencias
      </div>
      <ul className="space-y-1">
        {SUGGESTIONS.map((s) => (
          <li key={s}>
            <button
              onClick={() => onPick(s)}
              className="w-full text-left text-[11px] px-2.5 py-1.5 rounded-sm border border-ink-700 text-ink-200 hover:border-accent/40 hover:bg-accent/5 transition-colors"
            >
              {s}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Bubble({ role, content }) {
  const isUser = role === 'user'
  return (
    <div className={`flex items-start gap-2 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div
        className={`w-6 h-6 rounded-sm flex items-center justify-center shrink-0 ${
          isUser ? 'bg-accent/15 text-accent-soft' : 'bg-ink-700 text-ink-200'
        }`}
      >
        {isUser ? (
          <User className="w-3 h-3" strokeWidth={1.7} />
        ) : (
          <Bot className="w-3 h-3" strokeWidth={1.7} />
        )}
      </div>
      <div
        className={`max-w-[85%] rounded-sm px-2.5 py-1.5 text-[11.5px] whitespace-pre-wrap leading-relaxed ${
          isUser ? 'bg-accent/10 text-ink-100' : 'bg-ink-800 text-ink-100'
        }`}
      >
        {content}
      </div>
    </div>
  )
}
