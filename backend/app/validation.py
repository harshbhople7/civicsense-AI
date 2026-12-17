"""Small, explicit input validators. Each returns a cleaned value or records a field error."""
import re

from flask import request

from .errors import ApiError, validation_error

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")


def json_body() -> dict:
    """Return the JSON object body or raise a precise 415/400."""
    if not request.is_json:
        raise ApiError(415, "unsupported_media_type", "Send the request body as application/json.")
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError(400, "bad_request", "The request body is not valid JSON or is not an object.")
    return data


class Fields:
    """Collects cleaned values and per-field errors, then raises one 422 if anything failed."""

    def __init__(self, source) -> None:
        self.source, self.errors, self.values = source, {}, {}

    def _raw(self, name):
        value = self.source.get(name)
        return value.strip() if isinstance(value, str) else value

    def text(self, name, *, min_len=1, max_len=255, required=True, label=None):
        label = label or name
        value = self._raw(name)
        if value in (None, ""):
            if required:
                self.errors[name] = f"{label.capitalize()} is required."
            self.values[name] = None
            return None
        if not isinstance(value, str):
            self.errors[name] = f"{label.capitalize()} must be text."
        elif len(value) < min_len:
            self.errors[name] = f"{label.capitalize()} must be at least {min_len} characters."
        elif len(value) > max_len:
            self.errors[name] = f"{label.capitalize()} must be at most {max_len} characters."
        else:
            self.values[name] = value
            return value
        return None

    def email(self, name="email"):
        value = self._raw(name)
        if not isinstance(value, str) or not value:
            self.errors[name] = "Email is required."
        elif len(value) > 255 or not EMAIL_RE.match(value):
            self.errors[name] = "Enter a valid email address."
        else:
            self.values[name] = value.lower()
            return self.values[name]
        return None

    def password(self, name="password"):
        value = self.source.get(name)  # never stripped: spaces may be intentional
        if not isinstance(value, str) or not value:
            self.errors[name] = "Password is required."
        elif not 8 <= len(value) <= 128:
            self.errors[name] = "Password must be 8 to 128 characters."
        elif not (re.search(r"[A-Za-z]", value) and re.search(r"\d", value)):
            self.errors[name] = "Password must contain at least one letter and one number."
        else:
            self.values[name] = value
            return value
        return None

    def choice(self, name, allowed, *, label=None):
        label = label or name
        value = self._raw(name)
        if value in allowed:
            self.values[name] = value
            return value
        self.errors[name] = f"{label.capitalize()} must be one of: {', '.join(sorted(allowed))}."
        return None

    def number(self, name, *, minimum, maximum, label=None):
        label = label or name
        value = self._raw(name)
        try:
            if value in (None, "") or isinstance(value, bool):
                raise ValueError
            number = float(value)
            if number != number or not minimum <= number <= maximum:  # NaN check + range
                raise ValueError
        except (TypeError, ValueError):
            self.errors[name] = f"{label.capitalize()} must be a number between {minimum} and {maximum}."
            return None
        self.values[name] = number
        return number

    def done(self) -> dict:
        if self.errors:
            raise validation_error(self.errors)
        return self.values
