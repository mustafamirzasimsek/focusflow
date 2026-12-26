import { CATEGORY_MAP, PRIORITY_MAP, SCHEDULE_LIST, type TodoItem, type TodoSubtask } from '../types/todo.ts';
import { readReceiptMarks } from '../utils/receiptMarks.ts';
import { salvageList } from './guardedJson.ts';

const has = <K extends string>(map: Record<K, unknown>, key: unknown): key is K =>
  typeof key === 'string' && Object.prototype.hasOwnProperty.call(map, key);
const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isSubtask = (value: unknown): value is TodoSubtask => {
  const item = value as Partial<TodoSubtask> | null;
  return item != null && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.done === 'boolean';
};

function isStoredTodo(value: unknown): value is TodoItem {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const todo = value as Partial<TodoItem>;
  return (
    typeof todo.id === 'string' &&
    todo.id.length > 0 &&
    typeof todo.title === 'string' &&
    typeof todo.completed === 'boolean' &&
    isTime(todo.createdAt) &&
    has(CATEGORY_MAP, todo.category) &&
    has(PRIORITY_MAP, todo.priority) &&
    (todo.note == null || typeof todo.note === 'string') &&
    (todo.resumeNote == null || typeof todo.resumeNote === 'string') &&
    (todo.subtasks == null || (Array.isArray(todo.subtasks) && todo.subtasks.every(isSubtask)))
  );
}

/** A task is worth keeping as long as it still has an id and a title. */
function repairTodo(row: Record<string, unknown>): TodoItem | null {
  if (isStoredTodo(row)) return row;
  const todo = row as { [K in keyof TodoItem]?: unknown };
  if (typeof todo.id !== 'string' || !todo.id || typeof todo.title !== 'string') return null;
  const subtasks = Array.isArray(todo.subtasks) ? todo.subtasks.filter(isSubtask) : [];
  return {
    id: todo.id,
    title: todo.title,
    ...(typeof todo.note === 'string' ? { note: todo.note } : {}),
    ...(typeof todo.resumeNote === 'string' ? { resumeNote: todo.resumeNote } : {}),
    ...(todo.starterTextCustomized === true ? { starterTextCustomized: true } : {}),
    category: has(CATEGORY_MAP, todo.category) ? todo.category : 'genel',
    priority: has(PRIORITY_MAP, todo.priority) ? todo.priority : 'orta',
    completed: todo.completed === true,
    createdAt: isTime(todo.createdAt) ? todo.createdAt : Date.now(),
    ...(isTime(todo.completedAt) ? { completedAt: todo.completedAt } : {}),
    ...(Number.isSafeInteger(todo.pomodoroCount) && Number(todo.pomodoroCount) >= 0 ? { pomodoroCount: Number(todo.pomodoroCount) } : {}),
    ...readReceiptMarks(todo),
    ...(subtasks.length ? { subtasks } : {}),
    ...(SCHEDULE_LIST.some(({ id }) => id === todo.schedule) ? { schedule: todo.schedule as TodoItem['schedule'] } : {}),
    ...(typeof todo.plannedOn === 'string' ? { plannedOn: todo.plannedOn } : {}),
  };
}

export const salvageTodos = (raw: string) => salvageList(raw, (rows) =>
  rows.every(isStoredTodo) && new Set(rows.map(({ id }) => id)).size === rows.length, repairTodo);
