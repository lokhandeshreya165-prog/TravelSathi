from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, log_audit, require_roles
from app.core.database import get_db
from app.models.marketplace import Booking, Business, Review
from app.models.operations import AuditLog, Notification, Report
from app.models.tourism import Destination, HiddenGem, Hotel, VerificationStatus
from app.models.trip import Trip
from app.models.user import User, UserRole
from app.schemas.common import MessageResponse
from app.schemas.planner import ReportCreate

router = APIRouter(tags=["Notifications, Reports & Admin"])


@router.get("/notifications")
def list_notifications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(30)
        .all()
    )
    return [
        {
            "id": n.id,
            "title": n.title,
            "message": n.message,
            "category": n.category,
            "is_read": n.is_read,
            "action_url": n.action_url,
            "created_at": n.created_at,
        }
        for n in rows
    ]


@router.patch("/notifications/{notification_id}/read", response_model=MessageResponse)
def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    n = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == current_user.id)
        .first()
    )
    if not n:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    n.is_read = True
    db.commit()
    return MessageResponse(message="Notification marked as read.")


@router.post("/reports", status_code=status.HTTP_201_CREATED)
def submit_report(
    payload: ReportCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rep = Report(reporter_id=current_user.id, **payload.model_dump())
    db.add(rep)
    db.commit()
    db.refresh(rep)
    return {"id": rep.id, "status": rep.status, "message": "Report submitted for admin review."}


@router.get("/admin/analytics")
def admin_analytics(
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    total_users = db.query(User).count()
    total_tourists = db.query(User).filter(User.role == UserRole.TOURIST).count()
    total_business_owners = db.query(User).filter(User.role == UserRole.BUSINESS_OWNER).count()
    total_destinations = db.query(Destination).count()
    total_hotels = db.query(Hotel).count()
    total_trips = db.query(Trip).count()
    total_bookings = db.query(Booking).count()
    pending_businesses = db.query(Business).filter(Business.status == VerificationStatus.PENDING).count()
    pending_hidden_gems = db.query(HiddenGem).filter(HiddenGem.status == VerificationStatus.PENDING).count()
    open_reports = db.query(Report).filter(Report.status == "OPEN").count()

    # Category breakdown for charts
    dests = db.query(Destination).all()
    cat_counts: dict[str, int] = {}
    for d in dests:
        cat_counts[d.category] = cat_counts.get(d.category, 0) + 1

    return {
        "kpis": {
            "total_users": total_users,
            "total_tourists": total_tourists,
            "total_business_owners": total_business_owners,
            "total_destinations": total_destinations,
            "total_hotels": total_hotels,
            "total_trips": total_trips,
            "total_bookings": total_bookings,
            "pending_business_approvals": pending_businesses,
            "pending_destination_approvals": pending_hidden_gems,
            "open_reports": open_reports,
        },
        "destination_categories": [{"category": k, "count": v} for k, v in cat_counts.items()],
    }


@router.get("/admin/approvals")
def admin_approvals(
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    businesses = db.query(Business).filter(Business.status == VerificationStatus.PENDING).all()
    gems = db.query(HiddenGem).filter(HiddenGem.status == VerificationStatus.PENDING).all()
    return {
        "pending_businesses": [
            {
                "id": b.id,
                "name": b.name,
                "category": b.category,
                "location_name": b.location_name,
                "owner_id": b.owner_id,
                "created_at": b.created_at,
            }
            for b in businesses
        ],
        "pending_hidden_gems": [
            {
                "id": g.id,
                "name": g.name,
                "category": g.category,
                "location_name": g.location_name,
                "submitted_by": g.submitted_by,
                "description": g.description,
                "created_at": g.created_at,
            }
            for g in gems
        ],
    }


@router.patch("/admin/businesses/{business_id}/verify")
def verify_business(
    business_id: int,
    status_value: VerificationStatus,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    biz = db.query(Business).filter(Business.id == business_id).first()
    if not biz:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Business not found.")
    biz.status = status_value
    db.add(
        Notification(
            user_id=biz.owner_id,
            title=f"Business Listing {status_value.value}",
            message=f"Your business '{biz.name}' was marked as {status_value.value} by TravelSathi Admin.",
            category="admin",
        )
    )
    log_audit(db, admin.id, "VERIFY_BUSINESS", "business", str(biz.id), {"status": status_value.value})
    return {"id": biz.id, "status": biz.status.value}


@router.patch("/admin/hidden-gems/{gem_id}/verify")
def verify_hidden_gem(
    gem_id: int,
    status_value: VerificationStatus,
    admin_note: str | None = None,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    gem = db.query(HiddenGem).filter(HiddenGem.id == gem_id).first()
    if not gem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hidden gem not found.")
    gem.status = status_value
    if admin_note:
        gem.admin_note = admin_note
    if gem.submitted_by:
        db.add(
            Notification(
                user_id=gem.submitted_by,
                title=f"Hidden Gem Submission {status_value.value}",
                message=f"Your submission '{gem.name}' was marked as {status_value.value}.",
                category="admin",
            )
        )
    log_audit(db, admin.id, "VERIFY_HIDDEN_GEM", "hidden_gem", str(gem.id), {"status": status_value.value})
    return {"id": gem.id, "status": gem.status.value}


@router.get("/admin/users")
def list_users_admin(admin: User = Depends(require_roles(UserRole.ADMIN)), db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "role": u.role.value,
            "is_active": u.is_active,
            "is_verified": u.is_verified,
            "created_at": u.created_at,
        }
        for u in users
    ]


@router.patch("/admin/users/{user_id}/status")
def toggle_user_status(
    user_id: int,
    is_active: bool,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if u.id == admin.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot deactivate your own admin account.")
    u.is_active = is_active
    log_audit(db, admin.id, "UPDATE_USER_STATUS", "user", str(u.id), {"is_active": is_active})
    return {"id": u.id, "is_active": u.is_active}


@router.patch("/admin/reviews/{review_id}/moderate")
def moderate_review(
    review_id: int,
    is_visible: bool,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    r = db.query(Review).filter(Review.id == review_id).first()
    if not r:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found.")
    r.is_visible = is_visible
    r.is_moderated = True
    log_audit(db, admin.id, "MODERATE_REVIEW", "review", str(r.id), {"is_visible": is_visible})
    return {"id": r.id, "is_visible": r.is_visible}


@router.get("/admin/reports")
def list_reports(admin: User = Depends(require_roles(UserRole.ADMIN)), db: Session = Depends(get_db)):
    rows = db.query(Report).order_by(Report.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "reporter_id": r.reporter_id,
            "target_type": r.target_type,
            "target_id": r.target_id,
            "reason": r.reason,
            "details": r.details,
            "status": r.status,
            "resolution_note": r.resolution_note,
            "created_at": r.created_at,
        }
        for r in rows
    ]


@router.patch("/admin/reports/{report_id}")
def resolve_report(
    report_id: int,
    status_value: str = "RESOLVED",
    resolution_note: str | None = None,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    r = db.query(Report).filter(Report.id == report_id).first()
    if not r:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
    r.status = status_value
    r.resolution_note = resolution_note
    log_audit(db, admin.id, "RESOLVE_REPORT", "report", str(r.id), {"status": status_value})
    return {"id": r.id, "status": r.status}


@router.get("/admin/audit-logs")
def get_audit_logs(admin: User = Depends(require_roles(UserRole.ADMIN)), db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(50).all()
    return [
        {
            "id": l.id,
            "actor_id": l.actor_id,
            "action": l.action,
            "resource_type": l.resource_type,
            "resource_id": l.resource_id,
            "details": l.details,
            "created_at": l.created_at,
        }
        for l in logs
    ]
