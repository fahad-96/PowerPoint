export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code?: string;
  public readonly details?: unknown;
  public readonly isOperational = true;

  constructor(message: string, statusCode = 400, code?: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export function assertFound<T>(value: T | null, entity = "Resource"): asserts value is T {
  if (!value) {
    throw new AppError(`${entity} not found`, 404, "NOT_FOUND");
  }
}
