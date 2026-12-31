export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const notFound = () => new HttpError(404, 'Not found.');
export const forbidden = () => new HttpError(403, 'Your role in this team does not allow this.');
export const badRequest = (message) => new HttpError(400, message);
