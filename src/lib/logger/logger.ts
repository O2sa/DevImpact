type LogLevel = "INFO" | "WARN" | "ERROR" | "DEBUG";

const LOG_LEVEL_COLORS: Record<LogLevel, string> = {
  INFO: "\x1b[32m", // Green
  WARN: "\x1b[33m", // Yellow
  ERROR: "\x1b[31m", // Red
  DEBUG: "\x1b[34m", // Blue
};

const RESET_COLOR = "\x1b[0m";

export function serializeLogValue(value: unknown): unknown {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      ...(value.stack ? { stack: value.stack } : {}),
    };
  }
  if (Array.isArray(value)) {
    return value.map(serializeLogValue);
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = serializeLogValue(v);
    }
    return out;
  }
  return value;
}

function writeLogLine(level: LogLevel, line: string): void {
  if (level === "ERROR") {
    console.error(line);
  } else if (level === "WARN") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

function log(level: LogLevel, message: string, data?: Record<string, unknown>) {
  const timestamp = new Date().toISOString();
  const serializedData = data ? (serializeLogValue(data) as Record<string, unknown>) : undefined;

  if (process.env.NODE_ENV === "production") {
    const entry = {
      timestamp,
      level,
      service: process.env.LOG_SERVICE?.trim() || "devimpact",
      message,
      ...(serializedData ? { data: serializedData } : {}),
    };
    writeLogLine(level, JSON.stringify(entry));
    return;
  }

  const color = LOG_LEVEL_COLORS[level];
  let logMessage = `${color}[${timestamp}] [${level}]${RESET_COLOR} ${message}`;

  if (serializedData) {
    logMessage += ` ${JSON.stringify(serializedData)}`;
  }

  writeLogLine(level, logMessage);
}

export const logger = {
  info: (message: string, data?: Record<string, unknown>) => log("INFO", message, data),
  warn: (message: string, data?: Record<string, unknown>) => log("WARN", message, data),
  error: (message: string, data?: Record<string, unknown>) => log("ERROR", message, data),
  debug: (message: string, data?: Record<string, unknown>) => log("DEBUG", message, data),
};
