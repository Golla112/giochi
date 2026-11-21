export class GameError extends Error {
  constructor(status, message, code = undefined) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const httpError = (status, message, code) => new GameError(status, message, code);
