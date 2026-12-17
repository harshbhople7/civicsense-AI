"""Consistent JSON error responses for the whole API."""
import logging

from flask import Flask, jsonify
from werkzeug.exceptions import HTTPException

from .responses import error_body

logger = logging.getLogger(__name__)

_SKIP_HEADERS = {"content-type", "content-length"}


class ApiError(Exception):
    """Raise anywhere in a request to produce a clean JSON error."""

    def __init__(self, status: int, code: str, message: str, fields: dict | None = None):
        super().__init__(message)
        self.status, self.code, self.message, self.fields = status, code, message, fields


def validation_error(fields: dict, message: str = "One or more fields are invalid.") -> ApiError:
    return ApiError(422, "validation_error", message, fields)


def json_error(status: int, code: str, message: str, fields: dict | None = None, data=None):
    response = jsonify(error_body(code, message, fields, data))
    response.status_code = status
    return response


def register_error_handlers(app: Flask) -> None:
    @app.errorhandler(ApiError)
    def handle_api_error(exc: ApiError):
        return json_error(exc.status, exc.code, exc.message, exc.fields)

    @app.errorhandler(HTTPException)
    def handle_http_exception(exc: HTTPException):
        status = exc.code or 500
        messages = {
            413: "The upload is too large.",
            429: "Too many requests. Please wait a moment and try again.",
        }
        response = json_error(status, exc.name.lower().replace(" ", "_"), messages.get(status, exc.description or exc.name))
        for key, value in exc.get_headers():
            if key.lower() not in _SKIP_HEADERS:
                response.headers[key] = value
        return response

    @app.errorhandler(Exception)
    def handle_unexpected(exc: Exception):
        logger.exception("Unhandled exception: %s", exc)
        return json_error(500, "internal_server_error", "An unexpected error occurred.")
