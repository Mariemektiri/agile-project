"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { api } from "@/lib/api";
import { apiErrorMessage, NETWORK_ERROR } from "@/lib/api-errors";
import {
  canReorderView,
  EMPTY_FILTERS,
  filterStories,
  replaceStory,
  reorder,
  SORT_KEYS,
  SORT_LABELS,
  sortStories,
  withMoscow,
  type BacklogFilters,
  type Moscow,
  type SortKey,
  type Story,
} from "@/lib/backlog";
import { can, canEditStory } from "@/lib/permissions";
import { MOSCOW_LABELS, MOSCOW_PRIORITIES, STATUS_LABELS, STORY_STATUSES } from "@/lib/schemas";
import type { Role } from "@/lib/session";
import { inputClass } from "@/components/form";
import { EmptyState } from "@/components/states";
import type { Epic } from "../project-data";

const putPriority = (id: number, priority: number) =>
  api.PUT("/api/user-stories/{id}/priority", { params: { path: { id }, query: { priority } } });

type Row = {
  story: Story;
  epicTitle?: string;
  projectId: number;
  draggable: boolean;
  canPrioritize: boolean;
  editable: boolean;
  busy: boolean;
  onMoscow: (story: Story, moscow: Moscow) => void;
};

function StoryRow({ story, epicTitle, projectId, draggable, canPrioritize, editable, busy, onMoscow }: Row) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: story.id!,
    disabled: !draggable,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      data-story-id={story.id}
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded border bg-white px-3 py-2 ${
        isDragging ? "relative z-10 border-slate-500 shadow-lg" : "border-slate-200"
      }`}
    >
      {draggable && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Déplacer « ${story.title} »`}
          className="cursor-grab touch-none rounded px-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing"
        >
          ⠿
        </button>
      )}
      <span className="w-8 shrink-0 text-right text-sm tabular-nums text-slate-500" title="Priorité numérique">
        {story.priority && story.priority > 0 ? story.priority : "—"}
      </span>
      {/* Au moins 10 rem pour le titre : sur mobile, MoSCoW et « Modifier » passent à la ligne */}
      <div className="min-w-40 flex-1">
        <p className="truncate font-medium" data-testid="story-title">{story.title || `Story #${story.id}`}</p>
        <p className="flex flex-wrap gap-2 text-xs text-slate-500">
          <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
            {story.status ? STATUS_LABELS[story.status] : "Sans statut"}
          </span>
          <span>{epicTitle ? `Epic : ${epicTitle}` : "Sans epic"}</span>
        </p>
      </div>
      <label className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
        MoSCoW
        <select
          value={story.moscowPriority ?? ""}
          disabled={!canPrioritize || busy}
          onChange={(e) => onMoscow(story, e.target.value as Moscow)}
          aria-label={`MoSCoW de « ${story.title} »`}
          className="rounded border border-slate-300 px-2 py-1 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500"
        >
          <option value="" disabled>
            Non définie
          </option>
          {MOSCOW_PRIORITIES.map((m) => (
            <option key={m} value={m}>
              {MOSCOW_LABELS[m]}
            </option>
          ))}
        </select>
      </label>
      {editable && (
        <Link href={`/projects/${projectId}/stories/${story.id}/edit`} className="text-sm text-slate-700 underline">
          Modifier
        </Link>
      )}
    </li>
  );
}

export function BacklogBoard({
  projectId,
  initialStories,
  epics,
  role,
}: {
  projectId: number;
  initialStories: Story[];
  epics: Epic[];
  role: Role | undefined;
}) {
  const [stories, setStories] = useState(initialStories);
  const [filters, setFilters] = useState<BacklogFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortKey>("rank");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<number>>(new Set());
  const [savingOrder, setSavingOrder] = useState(false);

  const canPrioritize = can(role, "changeStoryPriority");
  const reorderView = canReorderView(filters, sort);
  const draggable = canPrioritize && reorderView && !savingOrder;
  const visible = useMemo(() => sortStories(filterStories(stories, filters), sort), [stories, filters, sort]);
  const epicTitles = useMemo(() => new Map(epics.map((e) => [e.id, e.title])), [epics]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const setBusy = (id: number, busy: boolean) =>
    setPending((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });

  /** Sélecteur MoSCoW : mise à jour optimiste, retour arrière si l'API refuse. */
  const onMoscow = async (story: Story, moscow: Moscow) => {
    setError(null);
    setStories((list) => withMoscow(list, story.id!, moscow));
    setBusy(story.id!, true);
    try {
      const { data, error: body, response } = await api.PUT("/api/user-stories/{id}/moscow", {
        params: { path: { id: story.id! }, query: { priority: moscow } },
      });
      if (data) {
        setStories((list) => replaceStory(list, data));
      } else {
        setStories((list) => replaceStory(list, story));
        if (response.status !== 401) setError(`MoSCoW non enregistrée : ${apiErrorMessage(response, body)}`);
      }
    } catch {
      setStories((list) => replaceStory(list, story));
      setError(`MoSCoW non enregistrée : ${NETWORK_ERROR}`);
    } finally {
      setBusy(story.id!, false);
    }
  };

  /** Glisser-déposer : nouvel ordre affiché tout de suite, priorités 1..n envoyées à l'API. */
  const onDragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const snapshot = stories;
    const { next, updates } = reorder(sortStories(stories, "rank"), Number(active.id), Number(over.id));
    if (updates.length === 0) return;
    setError(null);
    setStories(next);
    setSavingOrder(true);
    const results = await Promise.all(
      updates.map((u) =>
        putPriority(u.id, u.priority).then(
          (r) => ({ update: u, ok: r.response.ok, response: r.response, body: r.error }),
          () => ({ update: u, ok: false, response: undefined, body: undefined }),
        ),
      ),
    );
    const failed = results.find((r) => !r.ok);
    if (failed) {
      // Retour arrière : ordre d'origine à l'écran, et priorités d'origine
      // renvoyées pour les stories que l'API avait déjà modifiées.
      setStories(snapshot);
      await Promise.all(
        results.filter((r) => r.ok).map((r) => putPriority(r.update.id, r.update.previous).catch(() => undefined)),
      );
      if (failed.response?.status !== 401) {
        setError(`Nouvel ordre non enregistré : ${apiErrorMessage(failed.response, failed.body)}`);
      }
    }
    setSavingOrder(false);
  };

  const update = (patch: Partial<BacklogFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const filtered = !canReorderView(filters, "rank");

  if (stories.length === 0) {
    return <EmptyState>Aucune user story dans ce projet.</EmptyState>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 rounded-lg bg-slate-50 p-4 md:grid-cols-5" role="search">
        <label className="flex flex-col gap-1 text-sm font-medium md:col-span-2">
          Recherche
          <input
            type="search"
            value={filters.search}
            onChange={(e) => update({ search: e.target.value })}
            placeholder="Titre, description, critères…"
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Statut
          <select value={filters.status} onChange={(e) => update({ status: e.target.value as BacklogFilters["status"] })} className={inputClass}>
            <option value="">Tous</option>
            {STORY_STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Priorité MoSCoW
          <select value={filters.moscow} onChange={(e) => update({ moscow: e.target.value as BacklogFilters["moscow"] })} className={inputClass}>
            <option value="">Toutes</option>
            {MOSCOW_PRIORITIES.map((m) => (
              <option key={m} value={m}>{MOSCOW_LABELS[m]}</option>
            ))}
            <option value="NONE">Non définie</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Epic
          <select value={filters.epic} onChange={(e) => update({ epic: e.target.value })} className={inputClass}>
            <option value="">Tous</option>
            <option value="NONE">Sans epic</option>
            {epics.map((e) => (
              <option key={e.id} value={String(e.id)}>{e.title || `Epic #${e.id}`}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium md:col-span-2">
          Tri
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={inputClass}>
            {SORT_KEYS.map((k) => (
              <option key={k} value={k}>{SORT_LABELS[k]}</option>
            ))}
          </select>
        </label>
        <div className="flex items-end justify-between gap-2 text-sm text-slate-600 md:col-span-3">
          <span data-testid="backlog-count">
            {visible.length} / {stories.length} user stor{stories.length > 1 ? "ies" : "y"}
          </span>
          {(filtered || sort !== "rank") && (
            <button type="button" onClick={() => { setFilters(EMPTY_FILTERS); setSort("rank"); }} className="underline">
              Réinitialiser
            </button>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {error} Les changements ont été annulés.
        </p>
      )}
      <p className="text-sm text-slate-500" data-testid="backlog-hint">
        {!canPrioritize
          ? "Lecture seule : seul le Product Owner peut prioriser le backlog."
          : reorderView
            ? savingOrder
              ? "Enregistrement du nouvel ordre…"
              : "Glissez les stories (poignée ⠿, ou Espace puis flèches au clavier) pour changer leur priorité."
            : "Glisser-déposer disponible en « Ordre du backlog », sans filtre ni recherche."}
      </p>

      {visible.length === 0 ? (
        <EmptyState>Aucune user story ne correspond aux filtres.</EmptyState>
      ) : (
        <DndContext id="backlog-dnd" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={visible.map((s) => s.id!)} strategy={verticalListSortingStrategy}>
            <ol className="flex flex-col gap-2" aria-label="User stories du backlog">
              {visible.map((s) => (
                <StoryRow
                  key={s.id}
                  story={s}
                  epicTitle={s.epic?.id ? epicTitles.get(s.epic.id) : undefined}
                  projectId={projectId}
                  draggable={draggable}
                  canPrioritize={canPrioritize}
                  editable={canEditStory(role)}
                  busy={pending.has(s.id!) || savingOrder}
                  onMoscow={onMoscow}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}
