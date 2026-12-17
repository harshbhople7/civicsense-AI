"""One JSON envelope for every response.

Success: {"success": true,  "data": ..., "meta": {...}?}
Failure: {"success": false, "error": {"code": "...", "message": "...", "fields": {...}?}}
"""
from flask import jsonify


def ok(data=None, status: int = 200, meta: dict | None = None):
    body = {"success": True, "data": data}
    if meta is not None:
        body["meta"] = meta
    return jsonify(body), status


def created(data=None):
    return ok(data, 201)


def error_body(code: str, message: str, fields: dict | None = None, data=None) -> dict:
    error = {"code": code, "message": message}
    if fields:
        error["fields"] = fields
    body = {"success": False, "error": error}
    if data is not None:
        body["data"] = data
    return body
