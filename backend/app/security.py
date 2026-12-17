"""Sessions, password hashing, role checks, CSRF guard and security headers."""
from functools import wraps

from flask import Flask, g, request, session
from werkzeug.security import check_password_hash, generate_password_hash

from .errors import ApiError
from .extensions import db
from .models.user import User

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
CSRF_HEADER = "X-Requested-With"

# Used to burn comparable CPU time when an email is unknown, so login timing does not reveal valid accounts.
_DUMMY_HASH = generate_password_hash("not-a-real-password")


def hash_password(password: str) -> str:
    return generate_password_hash(password)  # scrypt with a per-password random salt


def verify_password(user: User | None, password: str) -> bool:
    if user is None:
        check_password_hash(_DUMMY_HASH, password)
        return False
    return check_password_hash(user.password_hash, password)


def login_user(user: User) -> None:
    session.clear()  # drop any pre-login session (prevents session fixation)
    session["uid"] = user.user_id
    session.permanent = True


def logout_user() -> None:
    session.clear()


def current_user() -> User | None:
    if "_user" not in g:
        uid = session.get("uid")
        user = db.session.get(User, uid) if isinstance(uid, int) else None
        if user is None and uid is not None:
            session.clear()  # stale cookie for a deleted account
        g._user = user
    return g._user


def login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        if current_user() is None:
            raise ApiError(401, "unauthorized", "Please sign in to continue.")
        return view(*args, **kwargs)

    return wrapper


def role_required(*roles: str):
    """401 when signed out, 403 when signed in with the wrong role."""

    def decorator(view):
        @wraps(view)
        def wrapper(*args, **kwargs):
            user = current_user()
            if user is None:
                raise ApiError(401, "unauthorized", "Please sign in to continue.")
            if user.role not in roles:
                raise ApiError(403, "forbidden", "You don’t have permission to do that.")
            return view(*args, **kwargs)

        return wrapper

    return decorator


def register_security(app: Flask) -> None:
    @app.before_request
    def csrf_guard():
        # State-changing API calls must carry a custom header. Browsers refuse to attach one
        # to cross-site requests unless CORS explicitly allows it, so forged forms/links fail.
        if request.method not in SAFE_METHODS and request.path.startswith("/api/") and not request.headers.get(CSRF_HEADER):
            raise ApiError(403, "csrf_failed", f"Missing required {CSRF_HEADER} header.")

    @app.after_request
    def security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        if request.path.startswith("/api/") and not request.path.startswith("/api/uploads/"):
            response.headers.setdefault("Cache-Control", "no-store")
        return response
