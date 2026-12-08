'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { PartDetail } from '@/lib/types';
import { getDictionary } from '@/lib/i18n';
import { categoryLabel, descriptionLabel, sideLabel } from '@/lib/format';
import { StockIndicator } from './StockIndicator';
import { AddToBasketButton } from './AddToBasketButton';
import { TM1_ORIGIN } from '@/lib/tm1';

const OE_REFERENCE_SEARCH_FILTER = 66; // SearchFilters.OeReference | TradeReference_KARTREF

// sourceId: TM1 overwrites any useNewModal we send with a modal type derived
// from the top-level sourceId. Without one it picks "Morpheus", which renders
// an empty modal; "TMNOVA" maps to AppModal, which works.
function openOeAftermarket(oeNumber: string) {
  window.parent.postMessage(
    JSON.stringify({
      sourceId: 'TMNOVA',
      openArticleList: {
        direct: { query: oeNumber, searchFilter: OE_REFERENCE_SEARCH_FILTER },
        inModal: true,
      },
    }),
    TM1_ORIGIN,
  );
}

export function PartDetailModal({
  barcode,
  lid,
  onClose,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
}: {
  barcode: string;
  lid: string;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
}) {
  const dict = getDictionary(lid);
  const [part, setPart] = useState<PartDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setPart(null);
    fetch(`/api/part/${barcode}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) setPart(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [barcode]);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasPrev) onPrev();
      if (e.key === 'ArrowRight' && hasNext) onNext();
    }
    function handleMouseDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (modalRef.current?.contains(target)) return;
      if (target.closest('.part-modal-nav')) return;
      onClose();
    }
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [onClose, onPrev, onNext, hasPrev, hasNext]);

  const side = part ? sideLabel(part.side) : '';
  const imageBase = part?.isTool ? '/img/tools' : '/img';

  return (
    <div className="part-modal-overlay">
      <button
        type="button"
        className="part-modal-nav part-modal-nav--prev"
        onClick={onPrev}
        disabled={!hasPrev}
        aria-label="previous"
      >
        ‹
      </button>
      <div className="part-modal" ref={modalRef}>
        <button type="button" className="part-modal__close" onClick={onClose} aria-label="close">
          ✕
        </button>
        {loading || !part ? (
          <p className="loading-state">{dict.loadingMore}</p>
        ) : (
          <>
            <div className="panel part-header">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${imageBase}/${part.barcode}`} alt={part.barcode} className="part-image" />
              <div className="part-modal-info">
                <div className="part-modal-info__main">
                  <div className="part-modal-info__row">
                    <span className="part-modal-info__label">{dict.partNumberLabel}:</span>
                    <span className="part-modal-info__value">{part.wholesalerArticleNumber}</span>
                  </div>
                  <div className="part-modal-info__row">
                    <span className="part-modal-info__label">{dict.descriptionLabel}:</span>
                    <span className="part-modal-info__value">
                      {descriptionLabel(part.description, part.descriptionBg, lid)}
                      {side && ` ${side}`}
                    </span>
                  </div>
                  <div className="part-modal-info__row">
                    <span className="part-modal-info__label">{dict.categoryLabel}:</span>
                    <span className="part-modal-info__value">
                      {part.categoryRaw
                        ? categoryLabel(part.categoryRaw, part.categoryDescBg, lid)
                        : dict.uncategorized}
                    </span>
                    <StockIndicator stockAth={part.stockAth} stockThe={part.stockThe} lid={lid} />
                  </div>
                  {part.oemNumbers.length > 0 && (
                    <>
                      <h2 className="section-label">{dict.oemNumbers}</h2>
                      <ul className="oem-chip-list">
                        {part.oemNumbers.map((oem) => (
                          <li key={oem.oemCode}>
                            <button
                              type="button"
                              className="oem-chip"
                              onClick={() => openOeAftermarket(oem.oemCode)}
                            >
                              {oem.oemCode}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
                <div className="part-modal-info__side">
                  <span
                    className={`part-price ${part.salePrice == null ? 'part-price--empty' : ''}`}
                  >
                    {part.salePrice != null ? `${part.salePrice.toFixed(2)} €` : '—'}
                  </span>
                  <AddToBasketButton
                    wholesalerArticleNumber={part.wholesalerArticleNumber}
                    lid={lid}
                    inStock={part.stockAth || part.stockThe}
                  />
                </div>
              </div>
            </div>

            {part.applications.length > 0 && (
              <>
                <h2 className="section-label">{dict.usedIn}</h2>
                <ul className="detail-list">
                  {part.applications.map((app, i) => (
                    <li key={i}>
                      <Link
                        href={`/brands/${encodeURIComponent(app.brandName)}/models/${encodeURIComponent(app.modelGroup)}/${app.modelCode}/parts?lid=${lid}`}
                      >
                        {app.brandName} — {app.modelRaw}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </div>
      <button
        type="button"
        className="part-modal-nav part-modal-nav--next"
        onClick={onNext}
        disabled={!hasNext}
        aria-label="next"
      >
        ›
      </button>
    </div>
  );
}
