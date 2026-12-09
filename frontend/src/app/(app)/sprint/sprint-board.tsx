"use client";

import { useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { api } from "@/lib/api";
import { apiErrorMessage, NETWORK_ERROR } from "@/lib/api-errors";
import {
  COLUMN_LABELS,
  columnOf,
  groupByStatus,
  replaceTask,
  TASK_STATUSES,
  withTaskStatus,
  type Task,
  type TaskStatus,
} from "@/lib/sprint";
import { useOnline } from "@/lib/use-online";

type FailedMove = { task: Task; target: TaskStatus; message: string };

// Pointeur dans la colonne d'abord, sinon recouvrement (utile au clavier).
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length ? hits : rectIntersection(args);
};

function TaskCard({
  task,
  canMove,
  pending,
  onMove,
}: {
  task: Task;
  canMove: boolean;
  pending: boolean;
  onMove: (task: Task, target: TaskStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id!,
    disabled: !canMove || pending,
  });
  const current = columnOf(task);
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      data-task-id={task.id}
      className={`rounded border bg-white p-3 shadow-sm ${isDragging ? "relative z-10 border-slate-500 shadow-lg" : "border-slate-200"} ${pending ? "opacity-60" : ""}`}
    >
      <div className="flex items-start gap-2">
        {canMove && (
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Déplacer la tâche « ${task.title} »`}
            className="cursor-grab touch-none px-1 text-slate-400 hover:text-slate-700 active:cursor-grabbing"
          >
            ⠿
          </button>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-medium" data-testid="task-title">{task.title || `Tâche #${task.id}`}</p>
          {task.userStory?.title && <p className="truncate text-xs text-slate-500">Story : {task.userStory.title}</p>}
          <p className="text-xs text-slate-500">
            {task.developer?.username ? `Assignée à ${task.developer.username}` : "Non assignée"}
          </p>
          {pending && <p className="text-xs text-slate-500" role="status">Enregistrement…</p>}
        </div>
      </div>
      {canMove && (
        <div className="mt-2 flex flex-wrap gap-1">
          {TASK_STATUSES.filter((s) => s !== current).map((s) => (
            <button
              key={s}
              type="button"
              disabled={pending}
              onClick={() => onMove(task, s)}
              className="rounded border border-slate-300 px-2 py-0.5 text-xs hover:bg-slate-100 disabled:opacity-50"
            >
              → {COLUMN_LABELS[s]}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

function Column({ status, tasks, children }: { status: TaskStatus; tasks: Task[]; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={`Colonne ${COLUMN_LABELS[status]}`}
      data-column={status}
      className={`flex min-h-48 flex-col gap-2 rounded-lg p-3 ${isOver ? "bg-slate-200" : "bg-slate-100"}`}
    >
      <h3 className="flex items-center justify-between font-semibold">
        {COLUMN_LABELS[status]}
        <span className="rounded-full bg-white px-2 text-sm font-normal text-slate-600">{tasks.length}</span>
      </h3>
      {tasks.length === 0 ? <p className="py-4 text-center text-sm text-slate-400">Aucune tâche</p> : children}
    </section>
  );
}

export function SprintBoard({
  tasks,
  setTasks,
  canMove,
}: {
  tasks: Task[];
  setTasks: (update: (list: Task[]) => Task[]) => void;
  canMove: boolean;
}) {
  const [pending, setPending] = useState<Set<number>>(new Set());
  const [failed, setFailed] = useState<FailedMove | null>(null);
  const online = useOnline();
  const movable = canMove && online;

  const setBusy = (id: number, busy: boolean) =>
    setPending((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });

  /** Déplacement optimiste ; en cas d'échec, la carte revient dans sa colonne. */
  const move = async (task: Task, target: TaskStatus) => {
    if (columnOf(task) === target || pending.has(task.id!)) return;
    setFailed(null);
    setTasks((list) => withTaskStatus(list, task.id!, target));
    setBusy(task.id!, true);
    const rollback = (message: string) => {
      setTasks((list) => list.map((t) => (t.id === task.id ? task : t)));
      setFailed({ task, target, message });
    };
    try {
      const { data, error, response } = await api.PUT("/api/tasks/{id}/status", {
        params: { path: { id: task.id! }, query: { status: target } },
      });
      if (data) setTasks((list) => replaceTask(list, data));
      else if (response.status === 401) setTasks((list) => list.map((t) => (t.id === task.id ? task : t)));
      else rollback(apiErrorMessage(response, error));
    } catch {
      rollback(NETWORK_ERROR);
    } finally {
      setBusy(task.id!, false);
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return;
    const task = tasks.find((t) => t.id === Number(active.id));
    if (task) move(task, over.id as TaskStatus);
  };

  const columns = groupByStatus(tasks);

  return (
    <div className="flex flex-col gap-3">
      {!online && (
        <p role="alert" className="rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Vous êtes hors ligne : les déplacements sont suspendus jusqu&apos;au retour de la connexion.
        </p>
      )}
      {failed && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded bg-red-50 px-3 py-2 text-sm text-red-800">
          <span>
            « {failed.task.title} » n&apos;a pas pu passer en « {COLUMN_LABELS[failed.target]} » : {failed.message} La
            carte a été remise à sa place.
          </span>
          <button
            type="button"
            disabled={!online}
            onClick={() => {
              const current = tasks.find((t) => t.id === failed.task.id);
              if (current) move(current, failed.target);
            }}
            className="font-medium underline disabled:opacity-50"
          >
            Réessayer
          </button>
          <button type="button" onClick={() => setFailed(null)} className="underline">
            Fermer
          </button>
        </div>
      )}
      <DndContext id="sprint-board" sensors={sensors} collisionDetection={collision} onDragEnd={onDragEnd}>
        <div className="grid gap-4 md:grid-cols-3">
          {TASK_STATUSES.map((status) => (
            <Column key={status} status={status} tasks={columns[status]}>
              <ul className="flex flex-col gap-2">
                {columns[status].map((t) => (
                  <TaskCard key={t.id} task={t} canMove={movable} pending={pending.has(t.id!)} onMove={move} />
                ))}
              </ul>
            </Column>
          ))}
        </div>
      </DndContext>
    </div>
  );
}
