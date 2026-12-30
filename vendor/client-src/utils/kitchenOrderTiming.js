import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { ORDER_STATUS } from "./orderEditRules.js";

dayjs.extend(utc);
dayjs.extend(timezone);

// Umbral de aviso visual. Cambiar este valor permite ajustar los minutos.
export const KITCHEN_OVERDUE_MINUTES = 10;

const getStartedAt = order => {
  const date = order.orderDate;
  if (date && [date.year, date.month, date.day, date.hour, date.minute].every(value => value !== null && value !== undefined && value !== "")) {
    const part = value => String(value).padStart(2, "0");
    const text = `${date.year}-${part(date.month)}-${part(date.day)} ${part(date.hour)}:${part(date.minute)}:${part(date.second ?? 0)}`;
    try {
      const parsed = dayjs.tz(text, "America/Argentina/Buenos_Aires");
      if (parsed.isValid() && parsed.format("YYYY-MM-DD HH:mm:ss") === text) return parsed.valueOf();
    } catch { /* Usa createdAt si el formato histórico es inválido. */ }
  }
  const createdAt = order.createdAt ? Date.parse(order.createdAt) : NaN;
  return Number.isFinite(createdAt) ? createdAt : null;
};

export const getKitchenOrderTiming = (order, now = Date.now()) => {
  if (![ORDER_STATUS.PENDING, ORDER_STATUS.PREPARING].includes(order.status)) return null;
  const startedAt = getStartedAt(order);
  if (startedAt === null) return null;
  const elapsedMs = Math.max(0, now - startedAt);
  const seconds = Math.floor(elapsedMs / 1000);
  const part = value => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const elapsed = `${hours ? `${part(hours)}:` : ""}${part(Math.floor(seconds / 60) % 60)}:${part(seconds % 60)}`;
  return { elapsed, isOverdue: elapsedMs > KITCHEN_OVERDUE_MINUTES * 60 * 1000 };
};
