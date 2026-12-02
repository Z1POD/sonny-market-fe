// src/features/account/components/NotificationsPage.tsx
//
// Notification log (`GET /notifications/`) with channel filters and the preference toggles.

"use client";
import { Tip } from "@/components/ui/tip";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Bell, ChevronDown, Loader2, Settings2 } from "lucide-react";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { StageBand } from "@/shared/components/StageBand";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { notificationsInfiniteQuery } from "../queries";
import { accountApi } from "../api";
import { useUnreadNotifications } from "../useUnreadNotifications";
import { NotificationPrefsCard } from "./NotificationPrefsCard";
import type { AppNotification } from "../api";

const TABS = [
  { label: "All", value: "" },
  { label: "Telegram", value: "telegram" },
  { label: "Email", value: "email" },
  { label: "In-app", value: "in_app" },
];

/** Backend messages carry <b> tags; render them as plain text. */
function stripHtml(input: string): string {
  return (input ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function Row({ n, onRead }: { n: AppNotification; onRead: (id: string) => void }) {
  const unread = n.unread ?? !n.read_at;
  const [first = "", ...rest] = stripHtml(n.message).split("\n");
  const body = rest.join("\n").trim();
  const inner = (
    <>
      <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-foreground">
        <Bell className="h-[18px] w-[18px]" strokeWidth={1.5} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className="flex items-center gap-1.5 text-sm font-medium tracking-tight">{unread && <Tip label="Unread"><span className="h-2 w-2 shrink-0 rounded-full bg-gold" aria-label="Unread" /></Tip>}{first || n.event_type}</p>
          <time className="tabular shrink-0 text-[11px] font-normal text-muted-foreground" dateTime={n.created_at}>
            {formatDateTime(n.created_at)}
          </time>
        </div>
        {body && <p className="mt-1 whitespace-pre-line text-xs font-normal leading-relaxed text-muted-foreground">{body}</p>}
        {n.status === "failed" && <p className="mt-1 text-[11px] text-destructive">Delivery failed</p>}
      </div>
    </>
  );
  const cls = cn("flex gap-3.5 rounded-[28px] border bg-card p-4 transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.99]", unread ? "border-foreground/25" : "border-border");
  return n.metadata?.order_id ? (
    <Link to="/order/$orderId" params={{ orderId: n.metadata.order_id }} onClick={() => unread && onRead(n.id)} className={cn(cls, "transition-colors hover:border-foreground/30")}>
      {inner}
    </Link>
  ) : (
    <div className={cn(cls, unread && "cursor-pointer")} onClick={() => unread && onRead(n.id)}>{inner}</div>
  );
}

export function NotificationsPage() {
  const [channel, setChannel] = useState("");
  const [showPrefs, setShowPrefs] = useState(false);
  const { data, isLoading, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery(
    notificationsInfiniteQuery(channel ? { channel } : {}),
  );
  const items = data?.pages.flatMap((p) => p.results) ?? [];
  const qc = useQueryClient();
  const unreadCount = useUnreadNotifications();
  const refresh = () => qc.invalidateQueries({ queryKey: ["account", "notifications"] });
  const readOne = useMutation({ mutationFn: (id: string) => accountApi.markRead(id), onSuccess: refresh });
  const readAll = useMutation({ mutationFn: () => accountApi.markAllRead(), onSuccess: refresh });

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-background md:pt-16">
    <PageHeader backFallback="/profile" className="[&>div]:!h-14" />
    <StageBand
      className="[&>div]:!pb-3 [&>div]:!pt-2 md:[&>div]:!pt-4"
      inner="max-w-2xl"
      eyebrow="Inbox"
      title="Notifications"
      right={
        <div className="flex items-center gap-1">
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" className="text-xs" disabled={readAll.isPending} onClick={() => readAll.mutate()}>
              Mark all read
            </Button>
          )}
          <Button variant="secondary" size="sm" className="text-xs" onClick={() => setShowPrefs((v) => !v)} aria-expanded={showPrefs}>
            <Settings2 className="mr-1.5 h-4 w-4" strokeWidth={1.5} /> Preferences
            <ChevronDown className={cn("ml-1 h-4 w-4 transition-transform duration-300", showPrefs && "rotate-180")} />
          </Button>
        </div>
      }
    />
    <div className="mx-auto flex w-full max-w-2xl shrink-0 flex-col gap-4 px-5 pb-3 pt-4 md:px-10">

      {showPrefs && (
        <div className="silk-flat max-h-[45dvh] overflow-y-auto rounded-3xl px-5 py-1 animate-silk-rise">
          <NotificationPrefsCard />
        </div>
      )}

      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:-mx-10 md:px-10" role="tablist" aria-label="Channel">
        {TABS.map((t) => (
          <button
            key={t.value}
            role="tab"
            aria-selected={channel === t.value}
            onClick={() => setChannel(t.value)}
            className={cn(
              "min-h-11 shrink-0 rounded-full px-5 text-[13px] font-normal transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98]",
              channel === t.value ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 pb-10 pt-2 md:px-10">
      {isLoading ? (
        <div className="flex flex-col gap-3" aria-busy>
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-3xl bg-muted" />)}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <AlertCircle className="h-7 w-7 text-destructive/60" strokeWidth={1.5} />
          <p className="text-sm text-muted-foreground">{error.message || "Failed to load notifications"}</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>Try again</Button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-24 text-center animate-silk-rise">
          <p className="silk-display text-3xl">No notifications yet</p>
          <p className="text-sm font-normal text-muted-foreground">Order and payment updates will appear here.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((n) => <Row key={n.id} n={n} onRead={(id) => readOne.mutate(id)} />)}
          {hasNextPage && (
            <Button variant="outline" size="sm" className="mx-auto mt-2" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
              {isFetchingNextPage ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Loading…</> : "Load more"}
            </Button>
          )}
        </div>
      )}
    </div>
    </div>
    </div>
  );
}
