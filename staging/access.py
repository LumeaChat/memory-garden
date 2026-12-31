"""Entitlements come from the current verified session, never the save."""
from fastapi import HTTPException
from sqlalchemy.orm import object_session

FREE = 50


def ownership(subject):
    from commerce import owned
    return owned(object_session(subject), subject.id)


def require_level(subject, game, level):
    if level > FREE and (game, "life") not in ownership(subject):
        raise HTTPException(403, "Upgrade required. Sign in to the purchasing account to restore access.")
