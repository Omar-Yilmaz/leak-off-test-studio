import React, { useState } from 'react';
import { Crosshair, ShieldAlert, Wrench } from 'lucide-react';
import { EQUIPMENT_CATALOG, type CameraPresetId, type EquipmentItem } from '../data/lotKnowledge';
import { UI_COPY, type Lang } from '../data/i18n';

interface EquipmentInspectorProps {
  selectedId: string | null;
  lang: Lang;
  onSelect: (id: string) => void;
  onJumpTo3D: (preset: CameraPresetId, equipId: string) => void;
}

export const EquipmentInspector: React.FC<EquipmentInspectorProps> = ({
  selectedId,
  lang,
  onSelect,
  onJumpTo3D,
}) => {
  const t = UI_COPY[lang].equipment;
  const [zoneFilter, setZoneFilter] = useState<'ALL' | 'SURFACE' | 'WELLHEAD' | 'SUBSURFACE'>('ALL');

  const items = EQUIPMENT_CATALOG.filter((item) => zoneFilter === 'ALL' || item.zone === zoneFilter);
  const active: EquipmentItem =
    EQUIPMENT_CATALOG.find((e) => e.id === selectedId) ?? EQUIPMENT_CATALOG[0];

  const zoneLabel = (zone: EquipmentItem['zone']) =>
    zone === 'SURFACE' ? t.zoneSurface : zone === 'WELLHEAD' ? t.zoneWellhead : t.zoneSubsurface;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-5 lot-plate p-4 flex flex-col gap-3">
        <h2 className="text-base font-bold flex items-center gap-2 text-[var(--text-primary)]">
          <Wrench className="h-4 w-4 text-[var(--accent-signal)]" />
          <span>{t.heading}</span>
        </h2>

        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            [
              ['ALL', t.filterAll],
              ['WELLHEAD', t.filterWellhead],
              ['SURFACE', t.filterSurface],
              ['SUBSURFACE', t.filterSubsurface],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setZoneFilter(id)}
              className={`lot-btn rounded-[2px] px-2.5 py-1 border ${
                zoneFilter === id
                  ? 'border-[var(--surface-shell)] bg-[var(--surface-shell)] text-white font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-inset)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-1.5 max-h-[540px] overflow-y-auto pe-1">
          {items.map((item) => {
            const selected = item.id === active.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`lot-btn text-start w-full rounded-[2px] border px-3 py-2.5 ${
                  selected
                    ? 'border-[var(--accent-signal)] bg-[var(--accent-signal-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-inset)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-baseline gap-2">
                    <span className="lot-mono text-[var(--accent-signal)] text-xs w-5 shrink-0 font-bold">
                      {String(item.order).padStart(2, '0')}
                    </span>
                    <span>{lang === 'ar' ? item.nameAr : item.nameEn}</span>
                  </span>
                  <span className="text-[11px] shrink-0 rounded-[3px] border border-[var(--border-hairline)] px-1.5 py-0.5 bg-[var(--surface-plate)] text-[var(--text-secondary)]">
                    {zoneLabel(item.zone)}
                  </span>
                </div>
                {lang === 'ar' && (
                  <div className="text-xs text-[var(--text-muted)] mt-0.5">
                    <bdi dir="ltr">{item.nameEn}</bdi>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-7 lot-plate p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h2 className="text-xl font-bold text-[var(--text-primary)]">
              <span className="lot-mono text-[var(--accent-signal)] text-base me-2">
                {String(active.order).padStart(2, '0')}
              </span>
              {lang === 'ar' ? active.nameAr : active.nameEn}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              {lang === 'ar' ? <bdi dir="ltr">{active.nameEn}</bdi> : active.nameAr} • {zoneLabel(active.zone)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onJumpTo3D(active.cameraPreset, active.id)}
            className="lot-btn inline-flex items-center gap-2 rounded-[2px] bg-[var(--surface-shell)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--surface-shell-hover)]"
          >
            <Crosshair className="h-4 w-4" />
            <span>{t.jump3d}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="lot-inset p-3">
            <div className="text-xs text-[var(--text-muted)] mb-1">{t.specLabel}</div>
            <div className="lot-mono font-semibold text-[var(--accent-cobalt)]">{active.spec}</div>
          </div>
          <div className="lot-inset p-3">
            <div className="text-xs text-[var(--text-muted)] mb-1">{t.ratingLabel}</div>
            <div className="lot-mono font-semibold text-[var(--accent-safe)]">{active.rating}</div>
          </div>
        </div>

        <div className="lot-inset p-4">
          <h3 className="text-sm font-bold text-[var(--text-primary)] mb-1.5">{t.roleHeading}</h3>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {lang === 'ar' ? active.roleAr : active.roleEn}
          </p>
        </div>

        <div className="rounded-[4px] border border-[var(--accent-signal)]/45 bg-[var(--accent-signal-soft)] p-4 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-[var(--accent-signal)] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-[var(--accent-signal)] mb-1">{t.riskHeading}</h3>
            <p className="text-sm text-[var(--text-primary)] leading-relaxed">
              {lang === 'ar' ? active.failureRiskAr : active.failureRiskEn}
            </p>
          </div>
        </div>

        <div className="lot-inset p-4 text-xs text-[var(--text-secondary)] leading-relaxed flex flex-col gap-1">
          <strong className="text-[var(--accent-cobalt)] block">{t.whereNoteTitle}</strong>
          <span>{t.whereNoteBody}</span>
        </div>
      </div>
    </div>
  );
};
