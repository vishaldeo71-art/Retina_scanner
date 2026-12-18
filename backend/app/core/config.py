from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "RetinaScan AI API"
    app_version: str = "1.0.0"
    allowed_origins: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://rretinascanner.vercel.app",
    ]
    max_upload_bytes: int = 15 * 1024 * 1024
    rate_limit_per_minute: int = 60

    supabase_url: str = ""
    supabase_publishable_key: str = ""

    checkpoint_path: Path = Path("../ml/checkpoints/retinascan_efficientnet_b0.pth")
    evaluation_results_path: Path = Path("../ml/evaluation/results.json")
    storage_dir: Path = Path("./data/scans")


settings = Settings()
settings.storage_dir.mkdir(parents=True, exist_ok=True)
