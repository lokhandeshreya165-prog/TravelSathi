from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.tourism import SavedPlace
from app.models.user import User, UserPreference, UserProfile
from app.schemas.auth import (
    SavedPlaceCreate,
    SavedPlaceOut,
    UserMeResponse,
    UserMeUpdate,
)
from app.schemas.common import MessageResponse
from app.services.external.storage_service import StorageService

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserMeResponse)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user = (
        db.query(User)
        .options(joinedload(User.profile), joinedload(User.preferences))
        .filter(User.id == current_user.id)
        .first()
    )
    return user


@router.put("/me", response_model=UserMeResponse)
def update_me(
    payload: UserMeUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .options(joinedload(User.profile), joinedload(User.preferences))
        .filter(User.id == current_user.id)
        .first()
    )
    if payload.full_name:
        user.full_name = payload.full_name.strip()

    if payload.profile:
        if not user.profile:
            user.profile = UserProfile(user_id=user.id)
        for field, val in payload.profile.model_dump(exclude_unset=True).items():
            setattr(user.profile, field, val)

    if payload.preferences:
        if not user.preferences:
            user.preferences = UserPreference(user_id=user.id)
        for field, val in payload.preferences.model_dump(exclude_unset=True).items():
            setattr(user.preferences, field, val)

    db.commit()
    db.refresh(user)
    return user


@router.post("/me/presigned-upload")
def get_presigned_upload(
    filename: str,
    content_type: str = "image/jpeg",
    current_user: User = Depends(get_current_user),
):
    return StorageService.create_presigned_upload(filename, content_type, folder=f"users/{current_user.id}")


@router.post("/me/avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    url = await StorageService.save_local_upload(file, subfolder="avatars")
    profile = db.query(UserProfile).filter(UserProfile.user_id == current_user.id).first()
    if not profile:
        profile = UserProfile(user_id=current_user.id, avatar_url=url)
        db.add(profile)
    else:
        profile.avatar_url = url
    db.commit()
    return {"avatar_url": url}


@router.get("/me/saved", response_model=List[SavedPlaceOut])
def list_saved_places(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(SavedPlace)
        .filter(SavedPlace.user_id == current_user.id)
        .order_by(SavedPlace.created_at.desc())
        .all()
    )


@router.post("/me/saved", response_model=SavedPlaceOut, status_code=status.HTTP_201_CREATED)
def save_place(
    payload: SavedPlaceCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = (
        db.query(SavedPlace)
        .filter(
            SavedPlace.user_id == current_user.id,
            SavedPlace.place_type == payload.place_type,
            SavedPlace.place_id == payload.place_id,
        )
        .first()
    )
    if existing:
        return existing

    item = SavedPlace(
        user_id=current_user.id,
        place_type=payload.place_type,
        place_id=payload.place_id,
        place_name=payload.place_name,
        notes=payload.notes,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/me/saved/{saved_id}", response_model=MessageResponse)
def delete_saved_place(
    saved_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(SavedPlace)
        .filter(SavedPlace.id == saved_id, SavedPlace.user_id == current_user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved place not found.")
    db.delete(item)
    db.commit()
    return MessageResponse(message="Removed from saved places.")
