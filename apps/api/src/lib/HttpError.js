// apps/api/src/lib/HttpError.js
// `code` is a translation key (errors.*) the clients show in the user's language; `field` names the form field.
export class HttpError extends Error {
  constructor(status, code = "errors.generic", field) {
    super(code);
    this.status = status;
    this.code = code;
    this.field = field;
  }
}
