export type LogContext = Record<string, unknown>;

export type Logger = {
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
};

type LogLevel = "INFO" | "WARN" | "ERROR";

function formatContext(context?: LogContext): string {
  if (!context || Object.keys(context).length === 0) {
    return "";
  }

  return " " + Object.entries(context)
    .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
    .join(" ");
}

function formatLine(level: LogLevel, message: string, context?: LogContext): string {
  return `[${new Date().toISOString()}] ${level.padEnd(5)} ${message}${formatContext(context)}`;
}

export function createLogger(write: (line: string) => void = console.log): Logger {
  return {
    info(message, context) {
      write(formatLine("INFO", message, context));
    },
    warn(message, context) {
      write(formatLine("WARN", message, context));
    },
    error(message, context) {
      write(formatLine("ERROR", message, context));
    },
  };
}

export const logger = createLogger();
