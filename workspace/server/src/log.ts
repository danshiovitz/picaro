export enum LogLevel {
  Major = "major",
  Minor = "minor",
  Detail = "detail",
}

export type LogLine = {
  id: number;
  timestamp: number;
  level: LogLevel;
  content: string;
  source: string;
};

const lines: LogLine[] = [];
let nextId = 1;

export function addLog(
  level: LogLevel,
  content: string,
  source: string = "system",
): LogLine {
  const line: LogLine = {
    id: nextId++,
    timestamp: Date.now(),
    level,
    content,
    source,
  };
  lines.push(line);
  return line;
}

type LogFilters = {
  count?: number;
  maxId?: number;
  minId?: number;
  maxTime?: number;
  minTime?: number;
  minLevel?: LogLevel;
  source?: string;
  containsText?: string;
};

const levelRank: Record<LogLevel, number> = {
  [LogLevel.Detail]: 0,
  [LogLevel.Minor]: 1,
  [LogLevel.Major]: 2,
};

export function getLogs(filters: LogFilters = {}): LogLine[] {
  const count = Math.max(1, Math.min(1000, filters.count ?? 100));
  return lines
    .filter((line) =>
      filters.maxId === undefined ? true : line.id <= filters.maxId,
    )
    .filter((line) =>
      filters.minId === undefined ? true : line.id >= filters.minId,
    )
    .filter((line) =>
      filters.maxTime === undefined ? true : line.timestamp <= filters.maxTime,
    )
    .filter((line) =>
      filters.minTime === undefined ? true : line.timestamp >= filters.minTime,
    )
    .filter((line) =>
      filters.minLevel === undefined
        ? true
        : levelRank[line.level] >= levelRank[filters.minLevel],
    )
    .filter((line) => (filters.source ? line.source === filters.source : true))
    .filter((line) =>
      filters.containsText
        ? line.content
            .toLowerCase()
            .includes(filters.containsText.toLowerCase())
        : true,
    )
    .slice(-count)
    .reverse();
}
