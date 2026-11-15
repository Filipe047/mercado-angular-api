import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import type {
  NotificationCampaignCreate,
  NotificationCampaignDraftRequest,
  NotificationCategory,
  NotificationOut,
} from "../models";
import { MercadoApiService } from "../services/mercado-api.service";

type QueueFilter = "all" | "pending_approval" | "scheduled" | "completed";
type NotificationsView = "queue" | "calendar";
interface CalendarDay {
  date: string;
  label: string;
  events: NotificationOut[];
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  selector: "app-notifications",
  standalone: true,
  styleUrl: "./notifications.component.css",
  templateUrl: "./notifications.component.html",
})
export class NotificationsComponent {
  private readonly api = inject(MercadoApiService);
  readonly notifications = signal<NotificationOut[]>([]);
  readonly calendarEvents = signal<NotificationOut[]>([]);
  readonly view = signal<NotificationsView>("queue");
  readonly filter = signal<QueueFilter>("all");
  readonly loading = signal(true);
  readonly calendarLoading = signal(false);
  readonly calendarError = signal("");
  readonly error = signal("");
  readonly actionError = signal("");
  readonly busyId = signal<string | null>(null);
  readonly campaignFormOpen = signal(false);
  readonly campaignSaving = signal(false);
  readonly campaignDrafting = signal(false);
  readonly campaignError = signal("");
  readonly title = signal("");
  readonly category = signal<NotificationCategory>("general_campaign");
  readonly scheduledAt = signal("");
  readonly subject = signal("");
  readonly body = signal("");
  readonly campaignBrief = signal("");

  readonly counts = computed(() => {
    const items = this.notifications();
    return {
      pending: items.filter(
        (item) =>
          item.status === "pending_approval" && !this.isPrediction(item),
      ).length,
      scheduled: items.filter(
        (item) =>
          ["scheduled", "sending"].includes(item.status) &&
          !this.isPrediction(item),
      ).length,
      completed: items.filter((item) =>
        ["sent", "failed"].includes(item.status),
      ).length,
    };
  });

  readonly visibleNotifications = computed(() => {
    const items = [...this.notifications()].sort(
      (a, b) => this.timeValue(a.scheduledAt) - this.timeValue(b.scheduledAt),
    );
    switch (this.filter()) {
      case "pending_approval":
        return items.filter((item) => item.status === "pending_approval");
      case "scheduled":
        return items.filter((item) =>
          ["scheduled", "sending"].includes(item.status),
        );
      case "completed":
        return items.filter((item) => ["sent", "failed"].includes(item.status));
      default:
        return items;
    }
  });

  readonly calendarDays = computed<CalendarDay[]>(() => {
    const grouped = new Map<string, NotificationOut[]>();
    for (const event of this.calendarEvents()) {
      const day = this.dateKey(event.scheduledAt);
      if (!day) continue;
      grouped.set(day, [...(grouped.get(day) ?? []), event]);
    }
    return [...grouped.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([date, events]) => ({
        date,
        label: new Intl.DateTimeFormat("pt-AO", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }).format(new Date(`${date}T12:00:00`)),
        events: events.sort(
          (a, b) =>
            this.timeValue(a.scheduledAt) - this.timeValue(b.scheduledAt),
        ),
      }));
  });

  readonly campaignCategories: Array<{
    value: NotificationCategory;
    label: string;
  }> = [
    { value: "general_campaign", label: "Campanha geral" },
    { value: "seasonal_campaign", label: "Campanha sazonal" },
    { value: "extraordinary", label: "Mensagem extraordinária" },
  ];

  constructor() {
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.error.set("");
    this.api.notifications().subscribe({
      next: (items) => {
        this.notifications.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(
          "Não foi possível carregar as notificações. Tente novamente.",
        );
        this.loading.set(false);
      },
    });
    const range = this.calendarRange();
    this.calendarLoading.set(true);
    this.calendarError.set("");
    this.api.notificationCalendar(range.start, range.end).subscribe({
      next: (events) => {
        this.calendarEvents.set(events);
        this.calendarLoading.set(false);
      },
      error: () => {
        this.calendarEvents.set([]);
        this.calendarError.set(
          "Não foi possível carregar os eventos do calendário. Tente novamente.",
        );
        this.calendarLoading.set(false);
      },
    });
  }

  openCampaignForm(): void {
    this.title.set("");
    this.category.set("general_campaign");
    this.subject.set("");
    this.body.set("");
    this.campaignBrief.set("");
    this.scheduledAt.set(this.defaultScheduleTime());
    this.campaignError.set("");
    this.campaignFormOpen.set(true);
  }

  closeCampaignForm(): void {
    this.campaignFormOpen.set(false);
  }

  draftCampaign(): void {
    const title = this.title().trim();
    if (title.length < 2 || this.campaignDrafting()) {
      this.campaignError.set("Indique primeiro o título da campanha.");
      return;
    }
    const payload: NotificationCampaignDraftRequest = {
      title,
      category: this.category(),
      brief: this.campaignBrief().trim(),
    };
    this.campaignDrafting.set(true);
    this.campaignError.set("");
    this.api.draftNotificationCampaign(payload).subscribe({
      next: (draft) => {
        this.subject.set(draft.subject);
        this.body.set(draft.body);
        this.campaignDrafting.set(false);
      },
      error: () => {
        this.campaignError.set(
          "Não foi possível preparar o texto agora. Pode escrever a mensagem manualmente e continuar.",
        );
        this.campaignDrafting.set(false);
      },
    });
  }

  createCampaign(): void {
    const title = this.title().trim();
    const subject = this.subject().trim();
    const body = this.body().trim();
    const when = new Date(this.scheduledAt());
    if (
      title.length < 2 ||
      subject.length < 2 ||
      body.length < 2 ||
      !this.scheduledAt() ||
      Number.isNaN(when.getTime())
    ) {
      this.campaignError.set(
        "Preencha o título, a data e hora, o assunto e a mensagem.",
      );
      return;
    }
    if (when.getTime() <= Date.now()) {
      this.campaignError.set("Escolha uma data e hora futuras.");
      return;
    }
    if (this.campaignSaving() || this.campaignDrafting()) return;

    const payload: NotificationCampaignCreate = {
      title,
      category: this.category(),
      scheduleMode: "fixed",
      scheduledAt: when.toISOString(),
      subject,
      body,
    };
    this.campaignSaving.set(true);
    this.campaignError.set("");
    this.api.createNotificationCampaign(payload).subscribe({
      next: () => {
        this.campaignSaving.set(false);
        this.campaignFormOpen.set(false);
        this.reload();
      },
      error: () => {
        this.campaignError.set(
          "Não foi possível guardar a campanha. Reveja os dados e tente novamente.",
        );
        this.campaignSaving.set(false);
      },
    });
  }

  approve(item: NotificationOut): void {
    this.review(item, "approve");
  }
  reject(item: NotificationOut): void {
    this.review(item, "reject");
  }

  isRetryable(item: NotificationOut): boolean {
    return (
      item.status === "failed" &&
      item.attemptCount < 3 &&
      ["stock_restock", "personalized_recommendation"].includes(item.category)
    );
  }

  retry(item: NotificationOut): void {
    if (!this.isRetryable(item) || this.busyId()) return;
    const confirmed = window.confirm(
      "O envio anterior pode ter sido aceite. Confirmaste a caixa de correio antes de pedir outra tentativa?",
    );
    if (!confirmed) return;
    this.busyId.set(item.id);
    this.actionError.set("");
    this.api.retryNotification(item.id).subscribe({
      next: (updated) => {
        this.notifications.update((items) =>
          items.map((entry) => (entry.id === item.id ? updated : entry)),
        );
        this.busyId.set(null);
        this.reload();
      },
      error: () => {
        this.actionError.set(
          "Não foi possível reenfileirar este envio. Reveja o consentimento, a disponibilidade do produto e o limite de tentativas.",
        );
        this.busyId.set(null);
      },
    });
  }

  private review(item: NotificationOut, action: "approve" | "reject"): void {
    if (
      this.isPrediction(item) ||
      item.status !== "pending_approval" ||
      this.busyId()
    )
      return;
    this.busyId.set(item.id);
    this.actionError.set("");
    const request =
      action === "approve"
        ? this.api.approveNotification(item.id)
        : this.api.rejectNotification(item.id);
    request.subscribe({
      next: (updated) => {
        this.notifications.update((items) =>
          items.map((entry) => (entry.id === item.id ? updated : entry)),
        );
        this.busyId.set(null);
        this.reload();
      },
      error: () => {
        this.actionError.set(
          action === "approve"
            ? "Não foi possível aprovar esta campanha. Tente novamente."
            : "Não foi possível rejeitar esta campanha. Tente novamente.",
        );
        this.busyId.set(null);
      },
    });
  }

  isPrediction(item: NotificationOut): boolean {
    return (
      item.id.startsWith("forecast-") || item.status === "predicted"
    );
  }

  statusLabel(status: string): string {
    const labels: Record<string, string> = {
      pending_approval: "A aguardar aprovação",
      scheduled: "Agendada",
      sending: "Em preparação",
      sent: "Concluída",
      failed: "Falhou",
      cancelled: "Cancelada",
      predicted: "Previsão",
    };
    return labels[status] ?? status;
  }

  categoryLabel(category: string): string {
    const labels: Record<string, string> = {
      stock_restock: "Alerta de reposição",
      personalized_recommendation: "Recomendação individual",
      general_campaign: "Campanha geral",
      seasonal_campaign: "Campanha sazonal",
      extraordinary: "Mensagem extraordinária",
    };
    return labels[category] ?? "Notificação";
  }

  dateLabel(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "Data por definir"
      : new Intl.DateTimeFormat("pt-AO", {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }).format(date);
  }

  private calendarRange(): { start: string; end: string } {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const last = new Date(now.getFullYear(), now.getMonth() + 3, 0);
    return {
      start: this.dateKey(first.toISOString()) ?? "",
      end: this.dateKey(last.toISOString()) ?? "",
    };
  }

  private defaultScheduleTime(): string {
    const date = new Date(Date.now() + 60 * 60 * 1000);
    date.setMinutes(0, 0, 0);
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 16);
  }

  private dateKey(value: string): string | null {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  private timeValue(value: string): number {
    const time = new Date(value).getTime();
    return Number.isNaN(time) ? 0 : time;
  }
}
