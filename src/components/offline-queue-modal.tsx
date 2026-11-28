"use client";

import { AlertTriangle, Clock3, RefreshCw, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { removeOfflineAction, updateOfflineActionStatus, type QueuedAction } from "@/lib/offline-queue";
import { Badge, Button, Modal, relativeTime } from "@/components/ui";

/**
 * Lets field volunteers inspect queued and `needs_attention` offline actions stored in IndexedDB,
 * re-queue items that failed validation after fixing issues, or remove obsolete local entries.
 */
export function OfflineQueueModal({
  items,
  online,
  syncing,
  onSync,
  close,
}: {
  items: QueuedAction[];
  online: boolean;
  syncing: boolean;
  onSync: () => void;
  close: () => void;
}) {
  const { t, num } = useI18n();

  return (
    <Modal
      title={t("Field Offline Queue")}
      subtitle={t("{count} locally queued operations in IndexedDB", { count: num(items.length) })}
      onClose={close}
    >
      <div className="offline-queue-modal-body">
        {items.length === 0 ? (
          <p className="empty-text">{t("All field entries are synced with the unit server.")}</p>
        ) : (
          <div className="offline-queue-list">
            {items.map((item) => {
              const needsAttention = item.status === "needs_attention";
              return (
                <article key={item.id ?? item.idempotencyKey ?? item.timestamp} className={`offline-queue-card ${needsAttention ? "is-attention" : ""}`}>
                  <div className="offline-queue-card-top">
                    <strong>{item.label}</strong>
                    <Badge tone={needsAttention ? "orange" : "yellow"}>
                      {needsAttention ? t("Needs attention") : t("Queued offline")}
                    </Badge>
                  </div>
                  <small className="offline-queue-meta">
                    <Clock3 size={12} /> {relativeTime(item.timestamp, t)}
                  </small>
                  {item.lastError && (
                    <div className="offline-queue-error" role="alert">
                      <AlertTriangle size={13} />
                      <span>{item.lastError}</span>
                    </div>
                  )}
                  <div className="offline-queue-card-actions">
                    {needsAttention && item.id != null && (
                      <Button
                        variant="secondary"
                        icon={RefreshCw}
                        onClick={() => void updateOfflineActionStatus(item.id!, "pending", undefined)}
                      >
                        {t("Re-queue")}
                      </Button>
                    )}
                    {item.id != null && (
                      <Button
                        variant="secondary"
                        icon={Trash2}
                        onClick={() => void removeOfflineAction(item.id!)}
                      >
                        {t("Discard")}
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="modal-actions">
        {items.length > 0 && (
          <Button variant="primary" icon={RefreshCw} disabled={!online || syncing} onClick={onSync}>
            {syncing ? t("Syncing...") : t("Sync now")}
          </Button>
        )}
        <Button variant="secondary" onClick={close}>{t("Close")}</Button>
      </div>
    </Modal>
  );
}
