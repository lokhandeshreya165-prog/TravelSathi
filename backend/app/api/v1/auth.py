from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, limiter, log_audit
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    create_action_token,
    create_refresh_token,
    decode_token,
    get_password_hash,
    verify_password,
)
from app.models.user import User, UserPreference, UserProfile
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    VerifyEmailRequest,
)
from app.schemas.common import MessageResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])
settings = get_settings()


@router.post("/register", status_code=status.HTTP_201_CREATED)
@limiter.limit("20/minute")
def register(request: Request, payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")

    assigned_role = payload.allowed_public_role()
    user = User(
        email=payload.email.lower(),
        hashed_password=get_password_hash(payload.password),
        full_name=payload.full_name.strip(),
        role=assigned_role,
        is_verified=False,
    )
    db.add(user)
    db.flush()
    db.add(UserProfile(user_id=user.id))
    db.add(UserPreference(user_id=user.id, interests=["Nature", "Food and culture"]))
    db.commit()
    db.refresh(user)

    verify_token = create_action_token(user.email, purpose="verify_email", minutes=1440)
    log_audit(db, user.id, "USER_REGISTER", "user", str(user.id), {"role": assigned_role.value}, request)

    response = {
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role.value,
            "is_verified": user.is_verified,
        },
        "access_token": create_access_token(user.id, user.role.value, user.email),
        "refresh_token": create_refresh_token(user.id, user.role.value),
        "token_type": "bearer",
        "message": "Registration successful. Please verify your email address.",
    }
    if settings.APP_ENV == "development":
        response["dev_verification_token"] = verify_token
    return response


@router.post("/login", response_model=TokenResponse)
@limiter.limit("30/minute")
def login(request: Request, payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is suspended.")

    log_audit(db, user.id, "USER_LOGIN", "user", str(user.id), {}, request)
    return TokenResponse(
        access_token=create_access_token(user.id, user.role.value, user.email),
        refresh_token=create_refresh_token(user.id, user.role.value),
        role=user.role,
        user_id=user.id,
        full_name=user.full_name,
        email=user.email,
    )


@router.post("/refresh")
def refresh_token(payload: RefreshRequest, db: Session = Depends(get_db)):
    decoded = decode_token(payload.refresh_token)
    if not decoded or decoded.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token.")
    user = db.query(User).filter(User.id == int(decoded["sub"]), User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found.")
    return {
        "access_token": create_access_token(user.id, user.role.value, user.email),
        "refresh_token": create_refresh_token(user.id, user.role.value),
        "token_type": "bearer",
    }


@router.post("/logout", response_model=MessageResponse)
def logout(current_user: User = Depends(get_current_user)):
    return MessageResponse(message="Logged out successfully.")


@router.post("/verify-email", response_model=MessageResponse)
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    decoded = decode_token(payload.token)
    if not decoded or decoded.get("type") != "verify_email":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired verification token.")
    user = db.query(User).filter(User.email == decoded["sub"]).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    user.is_verified = True
    db.commit()
    return MessageResponse(message="Email verified successfully.")


@router.post("/forgot-password")
@limiter.limit("10/minute")
def forgot_password(request: Request, payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    result = {"message": "If an account exists for that email, password reset instructions have been issued."}
    if user and settings.APP_ENV == "development":
        result["dev_reset_token"] = create_action_token(user.email, purpose="reset_password", minutes=30)
    return result


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    decoded = decode_token(payload.token)
    if not decoded or decoded.get("type") != "reset_password":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token.")
    user = db.query(User).filter(User.email == decoded["sub"]).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    user.hashed_password = get_password_hash(payload.new_password)
    db.commit()
    return MessageResponse(message="Password updated successfully.")


@router.get("/google/url")
def google_oauth_url():
    if not settings.GOOGLE_CLIENT_ID:
        return {
            "enabled": False,
            "message": "Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.",
        }
    params = urlencode(
        {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            "response_type": "code",
            "scope": "openid email profile",
            "access_type": "offline",
        }
    )
    return {"enabled": True, "url": f"https://accounts.google.com/o/oauth2/v2/auth?{params}"}
