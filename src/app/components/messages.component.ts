import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, OnInit, inject, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { FormsModule } from "@angular/forms";
import { EMPTY, Subscription, catchError, switchMap, takeWhile, tap, timer } from "rxjs";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import type { EligibleCustomer, MarketingBatchProgress, MarketingMessage } from "../models";
import { MercadoApiService } from "../services/mercado-api.service";

type Audience = "allEligible" | "selected";
type MessageDraft = { subject: string; body: string };

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  selector: "app-messages",
  standalone: true,
  styleUrl: "./messages.component.css",
  templateUrl: "./messages.component.html",
})
export class MessagesComponent implements OnInit, OnDestroy {
  private readonly api = inject(MercadoApiService);
  private readonly destroyRef = inject(DestroyRef);
  private batchPolling?: Subscription;

  readonly customers = signal<EligibleCustomer[]>([]);
  readonly messages = signal<MarketingMessage[]>([]);
  readonly batches = signal<MarketingBatchProgress[]>([]);
  readonly activeBatch = signal<MarketingBatchProgress | null>(null);
  readonly audience = signal<Audience>("allEligible");
  readonly selectedCustomers = signal<string[]>([]);
  readonly selectedMessages = signal<string[]>([]);
  readonly intervalSeconds = signal(10);
  readonly drafts: Record<string, MessageDraft> = {};
  readonly loadingCustomers = signal(true);
  readonly loadingMessages = signal(true);
  readonly loadingBatches = signal(true);
  readonly generating = signal(false);
  readonly queueing = signal(false);
  readonly busyMessageId = signal<string | null>(null);
  readonly customerError = signal("");
  readonly loadError = signal("");
  readonly actionError = signal("");
  readonly generationNote = signal("");
  readonly queueError = signal("");
  readonly pollingError = signal("");
  readonly batchLoadError = signal("");
  readonly successNote = signal("");

  ngOnInit(): void {
    this.loadCustomers();
    this.loadMessages();
    this.refreshBatches();
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  loadCustomers(): void {
    this.loadingCustomers.set(true);
    this.customerError.set("");
    this.api.eligibleMarketingCustomers().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (customers) => { this.customers.set(customers); this.loadingCustomers.set(false); },
      error: () => { this.customerError.set("Não foi possível carregar os clientes elegíveis. Tente novamente."); this.loadingCustomers.set(false); },
    });
  }

  loadMessages(): void {
    this.loadingMessages.set(true);
    this.loadError.set("");
    this.api.marketingMessages().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (messages) => { this.setMessages(messages); this.loadingMessages.set(false); },
      error: () => { this.loadError.set("Não foi possível carregar as mensagens. Tente novamente."); this.loadingMessages.set(false); },
    });
  }

  refreshBatches(): void {
    this.loadingBatches.set(true);
    this.batchLoadError.set("");
    this.api.marketingBatches().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (batches) => {
        this.batches.set(batches);
        this.loadingBatches.set(false);
        const active = batches.find((batch) => this.isBatchActive(batch.status));
        if (active) { this.activeBatch.set(active); this.startPolling(active.id); }
        else this.activeBatch.set(batches[0] ?? null);
      },
      error: () => {
        this.batchLoadError.set("Não foi possível carregar os envios recentes.");
        this.loadingBatches.set(false);
      },
    });
  }

  setAudience(value: Audience): void {
    this.audience.set(value);
    this.actionError.set("");
  }

  toggleCustomer(customerId: string, checked: boolean): void {
    this.selectedCustomers.update((ids) => checked ? [...new Set([...ids, customerId])] : ids.filter((id) => id !== customerId));
  }

  toggleMessage(messageId: string, checked: boolean): void {
    this.selectedMessages.update((ids) => checked ? [...new Set([...ids, messageId])] : ids.filter((id) => id !== messageId));
  }

  hasApprovedMessages(): boolean {
    return this.messages().some((message) => this.isApproved(message));
  }

  selectAllApprovedMessages(): void {
    this.selectedMessages.set(this.messages().filter((message) => this.isApproved(message)).map((message) => message.id));
    this.queueError.set("");
  }

  clearMessageSelection(): void {
    this.selectedMessages.set([]);
    this.queueError.set("");
  }

  generateMessages(): void {
    if (this.generating()) return;
    const audience = this.audience();
    const customerIds = this.selectedCustomers();
    if (audience === "selected" && customerIds.length === 0) {
      this.actionError.set("Escolha pelo menos um cliente elegível.");
      return;
    }
    this.generating.set(true);
    this.actionError.set("");
    this.successNote.set("");
    this.generationNote.set("");
    this.api.generateMarketingMessages({ audience, ...(audience === "selected" ? { customerIds } : {}) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.generationNote.set(`${response.generatedCount} ${response.generatedCount === 1 ? "mensagem gerada" : "mensagens geradas"}${response.skippedCount ? ` · ${response.skippedCount} cliente(s) sem mensagem` : ""}.`);
        this.generating.set(false);
        this.selectedCustomers.set([]);
        this.setMessages(response.messages);
        this.loadingMessages.set(false);
        this.loadMessages();
      },
      error: (error: unknown) => { this.actionError.set(this.responseMessage(error, "Não foi possível gerar as mensagens. Tente novamente.")); this.generating.set(false); },
    });
  }

  saveMessage(message: MarketingMessage): void {
    const draft = this.drafts[message.id];
    const subject = draft?.subject.trim() ?? "";
    const body = draft?.body.trim() ?? "";
    if (!subject || !body) { this.actionError.set("O assunto e a mensagem não podem ficar vazios."); return; }
    if (this.busyMessageId()) return;
    this.busyMessageId.set(message.id);
    this.actionError.set("");
    this.api.updateMarketingMessage(message.id, { subject, body }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (updated) => { this.replaceMessage(updated); this.successNote.set("Alterações guardadas."); this.busyMessageId.set(null); },
      error: (error: unknown) => { this.actionError.set(this.responseMessage(error, "Não foi possível guardar esta mensagem. Tente novamente.")); this.busyMessageId.set(null); },
    });
  }

  approve(message: MarketingMessage): void {
    if (!this.canApprove(message) || this.busyMessageId()) return;
    this.runMessageAction(message, this.api.approveMarketingMessage(message.id), "Não foi possível aprovar esta mensagem.");
  }

  regenerate(message: MarketingMessage): void {
    if (this.busyMessageId()) return;
    this.runMessageAction(message, this.api.regenerateMarketingMessage(message.id), "Não foi possível regenerar esta mensagem.");
  }

  sendOne(message: MarketingMessage): void {
    if (!this.isApproved(message) || this.queueing()) return;
    this.queueMessages([message.id]);
  }

  sendSelected(): void {
    const selected = this.messages().filter((message) => this.selectedMessages().includes(message.id) && this.isApproved(message));
    if (!selected.length) { this.queueError.set("Selecione pelo menos uma mensagem aprovada para enviar."); return; }
    this.queueMessages(selected.map((message) => message.id));
  }

  private queueMessages(messageIds: string[]): void {
    const intervalSeconds = Number(this.intervalSeconds());
    if (!Number.isInteger(intervalSeconds) || intervalSeconds < 1 || intervalSeconds > 3600) {
      this.queueError.set("O intervalo deve ser um número inteiro entre 1 e 3600 segundos.");
      return;
    }
    if (this.queueing()) return;
    this.queueing.set(true);
    this.queueError.set("");
    this.pollingError.set("");
    this.api.queueMarketingMessages(messageIds, intervalSeconds).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        this.api.marketingBatch(result.deliveryBatchId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (batch) => {
            this.queueing.set(false);
            this.batchLoadError.set("");
            this.loadingBatches.set(false);
            this.selectedMessages.set([]);
            this.activeBatch.set(batch);
            this.batches.update((batches) => [batch, ...batches.filter((item) => item.id !== batch.id)]);
            if (this.isBatchActive(batch.status)) this.startPolling(batch.id);
            this.loadMessages();
          },
          error: () => {
            this.queueing.set(false);
            this.selectedMessages.set([]);
            this.queueError.set("O envio foi iniciado, mas o progresso ainda não está disponível. Atualize a lista de envios.");
            this.refreshBatches();
          },
        });
      },
      error: (error: unknown) => { this.queueError.set(this.responseMessage(error, "Não foi possível iniciar o envio. Confirme que as mensagens estão aprovadas e tente novamente.")); this.queueing.set(false); },
    });
  }

  private runMessageAction(message: MarketingMessage, request: import("rxjs").Observable<MarketingMessage>, errorMessage: string): void {
    this.busyMessageId.set(message.id);
    this.actionError.set("");
    this.apiCall(request, (updated) => {
      this.replaceMessage(updated);
      this.successNote.set(updated.status === "approved" ? "Mensagem aprovada e pronta para envio." : "Mensagem regenerada.");
      this.busyMessageId.set(null);
    }, (error) => { this.actionError.set(this.responseMessage(error, errorMessage)); this.busyMessageId.set(null); });
  }

  private apiCall(request: import("rxjs").Observable<MarketingMessage>, onSuccess: (message: MarketingMessage) => void, onError: (error: unknown) => void): void {
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: onSuccess, error: onError });
  }

  private responseMessage(error: unknown, fallback: string): string {
    if (!(error instanceof HttpErrorResponse)) return fallback;
    const payload = error.error as { detail?: unknown } | null;
    const detail = typeof payload?.detail === "string" ? payload.detail.trim() : "";
    if (!detail || detail.length > 240 || /\b(?:api[_ -]?key|authorization|bearer|password|token|secret)\b|\b(?:coa_[a-z0-9]{8,}|sk-[a-z0-9_-]{8,})\b/i.test(detail)) return fallback;
    return detail;
  }

  private setMessages(messages: MarketingMessage[]): void {
    this.messages.set(messages);
    for (const message of messages) this.drafts[message.id] = { subject: message.subject, body: message.body };
    const ids = new Set(messages.filter((message) => this.isApproved(message)).map((message) => message.id));
    this.selectedMessages.update((selected) => selected.filter((id) => ids.has(id)));
  }

  private replaceMessage(updated: MarketingMessage): void {
    this.messages.update((items) => items.map((item) => item.id === updated.id ? updated : item));
    this.drafts[updated.id] = { subject: updated.subject, body: updated.body };
    if (!this.isApproved(updated)) this.selectedMessages.update((ids) => ids.filter((id) => id !== updated.id));
  }

  canEdit(message: MarketingMessage): boolean {
    return ["draft", "approved"].includes(message.status);
  }

  canApprove(message: MarketingMessage): boolean {
    return ["pending", "pending_approval", "draft", "generated"].includes(message.status);
  }

  isApproved(message: MarketingMessage): boolean { return message.status === "approved"; }

  statusLabel(status: string): string {
    const labels: Record<string, string> = {
      pending: "Pendente", pending_approval: "Pendente", draft: "Rascunho", generated: "Gerada",
      approved: "Aprovada", queued: "Na fila", sending: "A enviar", sent: "Enviada", failed: "Falhada",
      cancelled: "Cancelada", skipped: "Ignorada",
    };
    return labels[status] ?? status.replaceAll("_", " ");
  }

  isBatchActive(status: string): boolean { return ["queued", "pending", "running", "sending", "in_progress", "processing"].includes(status); }

  batchStatusLabel(status: string): string {
    const labels: Record<string, string> = { queued: "Na fila", pending: "Pendente", running: "Em execução", sending: "A enviar", in_progress: "Em execução", processing: "A processar", completed: "Concluído", complete: "Concluído", sent: "Concluído", failed: "Falhado", partially_failed: "Concluído com falhas", cancelled: "Cancelado" };
    return labels[status] ?? status.replaceAll("_", " ");
  }

  money(value: number): string { return new Intl.NumberFormat("pt-AO", { maximumFractionDigits: 0 }).format(value) + " Kz"; }

  private startPolling(batchId: string): void {
    this.stopPolling();
    this.batchPolling = timer(0, 4000).pipe(
      switchMap(() => this.api.marketingBatch(batchId).pipe(catchError(() => {
        this.pollingError.set("Não foi possível atualizar o progresso do envio. A tentar novamente…");
        return EMPTY;
      }))),
      tap((batch) => { this.activeBatch.set(batch); this.pollingError.set(""); this.batches.update((items) => [batch, ...items.filter((item) => item.id !== batch.id)]); }),
      takeWhile((batch) => this.isBatchActive(batch.status), true),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({ complete: () => { this.loadMessages(); this.refreshBatches(); } });
  }

  private stopPolling(): void { this.batchPolling?.unsubscribe(); this.batchPolling = undefined; }
}
