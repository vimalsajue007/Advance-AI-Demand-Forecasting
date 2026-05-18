from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
from datetime import datetime, timedelta
from app.db.database import get_db
from app.models.user import User
from app.models.dataset import Dataset
from app.models.forecast import Forecast
from app.core.security import get_current_user

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/stats")
def get_dashboard_stats(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    category: Optional[str] = None,
    region: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total_datasets = db.query(Dataset).filter(Dataset.owner_id == current_user.id).count()
    total_forecasts = db.query(Forecast).filter(Forecast.owner_id == current_user.id).count()

    forecasts = db.query(Forecast).filter(
        Forecast.owner_id == current_user.id,
        Forecast.status == "completed",
    ).all()

    accuracies = [f.accuracy_score for f in forecasts if f.accuracy_score is not None]
    avg_accuracy = round(sum(accuracies) / len(accuracies) * 100, 2) if accuracies else 0

    total_sales = 0.0
    monthly_data: dict = {}
    product_data: dict = {}
    region_data: dict = {}

    for forecast in forecasts:
        if forecast.historical_data:
            for row in forecast.historical_data:
                # Date filter
                if date_from and "ds" in row:
                    try:
                        if str(row["ds"]) < date_from:
                            continue
                    except Exception:
                        pass
                if date_to and "ds" in row:
                    try:
                        if str(row["ds"]) > date_to:
                            continue
                    except Exception:
                        pass

                if "ds" in row and "y" in row:
                    month_key = str(row["ds"])[:7]
                    val = float(row["y"])
                    monthly_data[month_key] = monthly_data.get(month_key, 0) + val
                    total_sales += val

                if "product" in row and "y" in row:
                    if not category or row.get("product") == category:
                        prod = row["product"]
                        product_data[prod] = product_data.get(prod, 0) + float(row["y"])

                if "region" in row and "y" in row:
                    if not region or row.get("region") == region:
                        reg = row["region"]
                        region_data[reg] = region_data.get(reg, 0) + float(row["y"])

    monthly_trends = [
        {"month": k, "sales": round(v, 2)}
        for k, v in sorted(monthly_data.items())[-12:]
    ]

    top_products = sorted(
        [{"product": k, "sales": round(v, 2)} for k, v in product_data.items()],
        key=lambda x: x["sales"], reverse=True,
    )[:10]

    region_breakdown = sorted(
        [{"region": k, "sales": round(v, 2)} for k, v in region_data.items()],
        key=lambda x: x["sales"], reverse=True,
    )

    recent_forecasts = [
        {
            "id": f.id, "name": f.name, "model": f.model_type,
            "accuracy": round(f.accuracy_score * 100, 2) if f.accuracy_score else None,
            "mae": round(f.mae, 4) if f.mae else None,
            "rmse": round(f.rmse, 4) if f.rmse else None,
            "status": f.status, "created_at": str(f.created_at),
        }
        for f in sorted(forecasts, key=lambda x: x.created_at, reverse=True)[:5]
    ]

    # Model performance breakdown
    model_performance = {}
    for f in forecasts:
        m = f.model_type
        if m not in model_performance:
            model_performance[m] = {"count": 0, "accuracy_sum": 0}
        model_performance[m]["count"] += 1
        if f.accuracy_score:
            model_performance[m]["accuracy_sum"] += f.accuracy_score

    model_breakdown = [
        {
            "model": k,
            "count": v["count"],
            "avg_accuracy": round(v["accuracy_sum"] / v["count"] * 100, 1) if v["count"] else 0,
        }
        for k, v in model_performance.items()
    ]

    return {
        "total_datasets": total_datasets,
        "total_forecasts": total_forecasts,
        "total_sales": round(total_sales, 2),
        "avg_accuracy": avg_accuracy,
        "monthly_trends": monthly_trends,
        "top_products": top_products,
        "region_breakdown": region_breakdown,
        "recent_forecasts": recent_forecasts,
        "model_breakdown": model_breakdown,
        "filters_applied": {
            "date_from": date_from, "date_to": date_to,
            "category": category, "region": region,
        },
    }


@router.get("/activity")
def get_recent_activity(
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Recent forecasting activity feed."""
    recent = db.query(Forecast).filter(
        Forecast.owner_id == current_user.id
    ).order_by(Forecast.created_at.desc()).limit(limit).all()

    return [
        {
            "id": f.id,
            "type": "forecast",
            "name": f.name,
            "model": f.model_type,
            "status": f.status,
            "accuracy": round(f.accuracy_score * 100, 1) if f.accuracy_score else None,
            "created_at": str(f.created_at),
        }
        for f in recent
    ]
