import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Marked } from 'marked';
import { AdminSessionService } from '../services/admin-session.service';
import { MercadoApiService } from '../services/mercado-api.service';
import type { AssistantHistoryMessage } from '../models';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  time: string;
  kind?: 'welcome' | 'error';
  mode?: string;
}

interface ChatConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

const MAX_CONVERSATIONS = 20;
const MAX_MESSAGES_PER_CONVERSATION = 100;
const MAX_CONTEXT_MESSAGES = 12;
const markdown = new Marked({ gfm: true, breaks: true });

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  selector: 'app-chat',
  standalone: true,
  styleUrl: './chat.component.css',
  templateUrl: './chat.component.html',
})
export class ChatComponent {
  private readonly api = inject(MercadoApiService);
  private readonly session = inject(AdminSessionService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly endMarker = viewChild<ElementRef<HTMLElement>>('endMarker');
  private readonly storageKey = `mercado-ai-chat-history:v1:${(this.session.currentAdmin()?.email ?? 'admin').toLowerCase()}`;

  readonly conversations = signal<ChatConversation[]>([]);
  readonly activeConversationId = signal('');
  readonly activeConversation = computed(() => this.conversations().find((conversation) => conversation.id === this.activeConversationId()) ?? null);
  readonly messages = computed(() => this.activeConversation()?.messages ?? []);
  readonly isSending = signal(false);
  readonly errorMessage = signal('');
  readonly storageWarning = signal('');
  draft = '';

  readonly suggestions = [
    { icon: 'chart', title: 'Previsão de procura', prompt: 'Quais produtos terão mais procura?' },
    { icon: 'box', title: 'Stock a repor', prompt: 'Que produtos devo repor?' },
    { icon: 'users', title: 'Segmentos', prompt: 'O que compram os clientes avulsos?' },
    { icon: 'receipt', title: 'Compras recentes', prompt: 'Mostre um resumo das compras recentes.' },
  ];
  readonly todayLabel = new Intl.DateTimeFormat('pt-AO', { day: 'numeric', month: 'long' }).format(new Date()).toLocaleUpperCase('pt-AO');

  constructor() {
    this.restoreConversations();
    effect(() => {
      this.messages();
      this.isSending();
      queueMicrotask(() => this.endMarker()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'end' }));
    });
  }

  ask(prompt: string): void {
    const question = prompt.trim();
    if (!question || this.isSending()) return;
    if (!this.activeConversation()) this.startNewConversation();

    const priorHistory = this.messages()
      .filter((message) => message.kind !== 'welcome' && message.kind !== 'error')
      .slice(-MAX_CONTEXT_MESSAGES)
      .map((message): AssistantHistoryMessage => ({ role: message.role, content: message.text.slice(0, 2000) }));

    const userMessage: ChatMessage = { id: this.newId(), role: 'user', text: question, time: this.now() };
    this.appendMessage(userMessage, question);
    this.draft = '';
    this.isSending.set(true);
    this.errorMessage.set('');

    this.api.ask(question, null, priorHistory).subscribe({
      next: (response) => {
        this.appendMessage({ id: this.newId(), role: 'assistant', text: response.answer, time: this.now(), mode: response.mode });
        this.isSending.set(false);
      },
      error: (error: unknown) => {
        const status = typeof error === 'object' && error !== null && 'status' in error ? Number((error as { status: unknown }).status) : 0;
        const message = status === 0
          ? 'Não foi possível obter uma resposta. Verifique a sua ligação e tente novamente.'
          : status === 401
            ? 'A sua sessão terminou. Entre novamente para continuar a conversa.'
            : 'Não consegui responder agora. Tente novamente.';
        this.errorMessage.set(message);
        this.appendMessage({ id: this.newId(), role: 'assistant', text: message, time: this.now(), kind: 'error' });
        this.isSending.set(false);
      },
    });
  }

  startNewConversation(): void {
    if (this.isSending()) return;
    const current = this.activeConversation();
    if (current && current.messages.every((message) => message.kind === 'welcome')) return;
    const conversation = this.createConversation();
    this.conversations.update((items) => [conversation, ...items].slice(0, MAX_CONVERSATIONS));
    this.activeConversationId.set(conversation.id);
    this.errorMessage.set('');
    this.draft = '';
    this.persistConversations();
  }

  selectConversation(id: string): void {
    if (this.isSending()) return;
    this.activeConversationId.set(id);
    this.errorMessage.set('');
    this.persistConversations();
  }

  deleteConversation(id: string, event: Event): void {
    event.stopPropagation();
    if (this.isSending()) return;
    const remaining = this.conversations().filter((conversation) => conversation.id !== id);
    if (remaining.length === 0) {
      const fresh = this.createConversation();
      this.conversations.set([fresh]);
      this.activeConversationId.set(fresh.id);
    } else {
      this.conversations.set(remaining);
      if (this.activeConversationId() === id) this.activeConversationId.set(remaining[0].id);
    }
    this.errorMessage.set('');
    this.persistConversations();
  }

  onComposerKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.ask(this.draft);
    }
  }

  renderMarkdown(source: string): string {
    return markdown.parse(source, { gfm: true, breaks: true, async: false }) as string;
  }

  trackById(_index: number, item: { id: string }): string { return item.id; }
  formatConversationDate(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('pt-AO', { day: '2-digit', month: '2-digit' }).format(date);
  }
  conversationPreview(conversation: ChatConversation): string {
    const latest = [...conversation.messages].reverse().find((message) => message.kind !== 'welcome');
    return latest?.text.replace(/\s+/g, ' ').slice(0, 58) || 'Nova conversa';
  }
  visibleProvider(mode?: string): string {
    if (!mode || mode === 'rules-demo') return 'Análise local';
    return 'Análise do Mercado';
  }
  get adminName(): string { return this.session.currentAdmin()?.name ?? 'Gestor'; }
  get initials(): string { return this.session.currentAdmin()?.initials ?? 'M'; }

  private appendMessage(message: ChatMessage, titleCandidate?: string): void {
    const activeId = this.activeConversationId();
    const updatedAt = new Date().toISOString();
    this.conversations.update((items) => items.map((conversation) => {
      if (conversation.id !== activeId) return conversation;
      const title = titleCandidate && conversation.title === 'Nova conversa' ? titleCandidate.trim().slice(0, 44) : conversation.title;
      return { ...conversation, title: title || conversation.title, updatedAt, messages: [...conversation.messages, message].slice(-MAX_MESSAGES_PER_CONVERSATION) };
    }));
    this.persistConversations();
  }

  private createConversation(): ChatConversation {
    const now = new Date().toISOString();
    return {
      id: this.newId(), title: 'Nova conversa', createdAt: now, updatedAt: now,
      messages: [{ id: this.newId(), role: 'assistant', text: 'Olá! Posso analisar compras, produtos, stock e tendências. Faça uma pergunta ou escolha uma sugestão para começar.', time: this.now(), kind: 'welcome' }],
    };
  }

  private restoreConversations(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed) || (typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { conversations?: unknown }).conversations))) {
        const restoredValues = Array.isArray(parsed) ? parsed : (parsed as { conversations: unknown[] }).conversations;
        const restored = restoredValues.filter((item): item is ChatConversation => this.isConversation(item)).slice(0, MAX_CONVERSATIONS);
        if (restored.length) {
          this.conversations.set(restored);
          const savedActiveId = !Array.isArray(parsed) && typeof (parsed as { activeConversationId?: unknown }).activeConversationId === 'string'
            ? (parsed as { activeConversationId: string }).activeConversationId
            : restored[0].id;
          this.activeConversationId.set(restored.some((item) => item.id === savedActiveId) ? savedActiveId : restored[0].id);
          return;
        }
      }
    } catch {
      this.storageWarning.set('Não foi possível abrir o histórico neste navegador.');
    }
    const fresh = this.createConversation();
    this.conversations.set([fresh]);
    this.activeConversationId.set(fresh.id);
    this.persistConversations();
  }

  private persistConversations(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify({
        activeConversationId: this.activeConversationId(),
        conversations: this.conversations().slice(0, MAX_CONVERSATIONS),
      }));
      this.storageWarning.set('');
    } catch {
      this.storageWarning.set('Não foi possível guardar o histórico neste navegador.');
    }
  }

  private isConversation(value: unknown): value is ChatConversation {
    if (typeof value !== 'object' || value === null) return false;
    const conversation = value as Partial<ChatConversation>;
    return typeof conversation.id === 'string'
      && typeof conversation.title === 'string'
      && typeof conversation.createdAt === 'string'
      && typeof conversation.updatedAt === 'string'
      && Array.isArray(conversation.messages)
      && conversation.messages.every((message) => typeof message.id === 'string'
        && (message.role === 'assistant' || message.role === 'user')
        && typeof message.text === 'string'
        && typeof message.time === 'string');
  }

  private newId(): string {
    return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
  private now(): string { return new Intl.DateTimeFormat('pt-AO', { hour: '2-digit', minute: '2-digit' }).format(new Date()); }
}
