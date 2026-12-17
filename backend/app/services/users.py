from .complaints import iso


def user_to_dict(user) -> dict:
    return {"id": user.user_id, "name": user.name, "email": user.email, "role": user.role, "createdAt": iso(user.created_at)}
