import { X } from 'lucide-react';
import type { GameChatMessage } from '../types/valorant';

interface ChatPanelProps {
  messages: GameChatMessage[];
  allyTeamId: string;
  onClose: () => void;
}

export function ChatPanel({ messages, allyTeamId, onClose }: ChatPanelProps) {
  return (
    <aside className="border border-white/[0.08] rounded-lg bg-[#111622]/90 overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2">
        <span className="font-display text-xs font-semibold uppercase tracking-wide text-slate-300">
          Chat en tiempo real
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white transition-colors"
          aria-label="Cerrar chat"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="max-h-44 overflow-y-auto px-4 py-2.5 space-y-1.5 text-xs">
        {messages.length === 0 ? (
          <p className="text-slate-500 py-2">
            Sin mensajes recientes en esta partida.
          </p>
        ) : (
          messages.map((m) => {
            const isAlly = m.teamId === allyTeamId;
            return (
              <div key={m.id} className="leading-relaxed">
                <span
                  className={`font-mono-tabular mr-1.5 ${
                    m.channel === 'Team' ? 'text-sky-400' : 'text-slate-400'
                  }`}
                >
                  [{m.channel}]
                </span>
                <span
                  className={`font-semibold mr-1 ${
                    m.isSelf
                      ? 'text-amber-300'
                      : isAlly
                        ? 'text-sky-300'
                        : 'text-rose-400'
                  }`}
                >
                  {m.senderName}
                  {m.agentName && m.senderName !== m.agentName ? ` (${m.agentName})` : ''}:
                </span>
                <span className="text-slate-200">{m.text}</span>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
