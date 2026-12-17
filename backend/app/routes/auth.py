from flask import Blueprint
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ..errors import ApiError
from ..extensions import db, limiter
from ..models import User
from ..responses import created, ok
from ..security import current_user, hash_password, login_required, login_user, logout_user, verify_password
from ..services.users import user_to_dict
from ..validation import Fields, json_body

auth_bp = Blueprint("auth", __name__, url_prefix="/auth")

EMAIL_TAKEN = ApiError(409, "email_taken", "An account with this email already exists.", {"email": "This email is already registered."})


@auth_bp.post("/register")
@limiter.limit("10 per hour")
def register():
    f = Fields(json_body())
    name, email, password = f.text("name", min_len=2, max_len=100), f.email(), f.password()
    f.done()

    if db.session.scalar(select(User.user_id).where(User.email == email)):
        raise EMAIL_TAKEN
    # The role is always "citizen" here. A client-supplied role is ignored; admins are created with the CLI.
    user = User(name=name, email=email, password_hash=hash_password(password), role="citizen")
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:  # two simultaneous registrations with the same email
        db.session.rollback()
        raise EMAIL_TAKEN from None
    login_user(user)
    return created(user_to_dict(user))


@auth_bp.post("/login")
@limiter.limit("10 per minute")
def login():
    body = json_body()
    email, password = body.get("email"), body.get("password")
    if not isinstance(email, str) or not isinstance(password, str) or not email.strip() or not password:
        raise ApiError(422, "validation_error", "Enter your email and password.", {"email": "Required.", "password": "Required."})

    user = db.session.scalar(select(User).where(User.email == email.strip().lower()))
    if not verify_password(user, password):
        raise ApiError(401, "invalid_credentials", "Incorrect email or password.")  # same message for unknown email and wrong password
    login_user(user)
    return ok(user_to_dict(user))


@auth_bp.post("/logout")
def logout():
    logout_user()  # idempotent: signing out twice is fine
    return ok({"loggedOut": True})


@auth_bp.get("/me")
@login_required
def me():
    return ok(user_to_dict(current_user()))
