"use client";

import { ChevronLeft, ChevronRight, Download, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState, type TouchEvent as ReactTouchEvent } from "react";
import { Modal } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

export type LightboxImage = {
  src: string;
  caption?: string;
  tag?: string;
  fig?: string;
};

export type LightboxRecord = {
  images: LightboxImage[];
  initialIndex?: number;
  title?: string;
  returnTo?: { type: string; record?: unknown };
};

/**
 * In-app image lightbox inside the shared Modal stack so field inspection photos, cash memos,
 * and conference posters stay inside the PWA shell with keyboard, touch-swipe, and zoom support.
 */
export function LightboxModal({
  record,
  close,
}: {
  record: LightboxRecord;
  close: () => void;
}) {
  const { t, num } = useI18n();
  const images = record.images?.length ? record.images : [];
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(0, record.initialIndex || 0), Math.max(0, images.length - 1))
  );
  const [zoomed, setZoomed] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const current = images[index];

  useEffect(() => {
    if (images.length <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setZoomed(false);
        setIndex((i) => (i > 0 ? i - 1 : images.length - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setZoomed(false);
        setIndex((i) => (i < images.length - 1 ? i + 1 : 0));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [images.length]);

  if (!current) return null;

  const onTouchStart = (e: ReactTouchEvent) => {
    if (zoomed) return;
    touchStartX.current = e.touches[0].clientX;
  };

  const onTouchEnd = (e: ReactTouchEvent) => {
    if (touchStartX.current === null || images.length <= 1 || zoomed) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(dx) > 40) {
      setIndex((i) => (dx > 0 ? (i > 0 ? i - 1 : images.length - 1) : i < images.length - 1 ? i + 1 : 0));
    }
    touchStartX.current = null;
  };

  const subtitle = images.length > 1
    ? t("Photo {current} of {total}", { current: num(index + 1), total: num(images.length) })
    : current.tag ? t(current.tag) : t("High-resolution inspection view");

  return (
    <Modal title={record.title || t("Photographic Evidence")} subtitle={subtitle} onClose={close} wide>
      <div className="lightbox-body">
        <div
          className={`lightbox-stage ${zoomed ? "is-zoomed" : ""}`}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <img
            src={current.src}
            alt={current.caption ? t(current.caption) : record.title || t("Inspection photograph")}
            onClick={() => setZoomed((z) => !z)}
            className={zoomed ? "lightbox-img zoomed" : "lightbox-img"}
          />

          {images.length > 1 && (
            <>
              <button
                type="button"
                className="lightbox-nav-btn lightbox-prev"
                onClick={() => {
                  setZoomed(false);
                  setIndex((i) => (i > 0 ? i - 1 : images.length - 1));
                }}
                aria-label={t("Previous photograph")}
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                className="lightbox-nav-btn lightbox-next"
                onClick={() => {
                  setZoomed(false);
                  setIndex((i) => (i < images.length - 1 ? i + 1 : 0));
                }}
                aria-label={t("Next photograph")}
              >
                <ChevronRight size={20} />
              </button>
            </>
          )}
        </div>

        {(current.caption || current.tag) && (
          <div className="lightbox-caption-bar">
            {current.fig && <span className="lightbox-fig-pill mono">{current.fig}</span>}
            {current.tag && <span className="lightbox-tag-pill">{t(current.tag)}</span>}
            {current.caption && <p>{t(current.caption)}</p>}
          </div>
        )}

        {images.length > 1 && (
          <div className="lightbox-thumbs" role="group" aria-label={t("Photo thumbnails")}>
            {images.map((img, idx) => (
              <button
                key={`${img.src}-${idx}`}
                type="button"
                className={`lightbox-thumb ${idx === index ? "is-active" : ""}`}
                onClick={() => {
                  setZoomed(false);
                  setIndex(idx);
                }}
                aria-label={t("View photo {n}", { n: num(idx + 1) })}
              >
                <img src={img.src} alt="" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="modal-actions">
        <button
          type="button"
          className="button button-secondary"
          onClick={() => setZoomed((z) => !z)}
        >
          {zoomed ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
          {zoomed ? t("Reset zoom") : t("Zoom 2×")}
        </button>
        <a
          href={current.src}
          download
          className="button button-secondary"
        >
          <Download size={15} />
          {t("Download")}
        </a>
        <button type="button" className="button button-primary" onClick={close}>
          {t("Close")}
        </button>
      </div>
    </Modal>
  );
}
