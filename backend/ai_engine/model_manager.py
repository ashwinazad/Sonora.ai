"""SONORA AI — AI Model Catalog & Local Cache Inspection."""

from __future__ import annotations

import os
from pathlib import Path
from typing import TypedDict


class ModelInfo(TypedDict):
    id: str
    name: str
    description: str
    stems: list[str]
    supports_6stem: bool
    est_vram_gb: float
    est_disk_mb: int
    cached: bool


MODEL_CATALOG: list[dict] = [
    {
        "id": "htdemucs",
        "name": "HTDemucs (Balanced)",
        "description": "Default 4-stem Hybrid Transformer Demucs (Vocals, Drums, Bass, Other).",
        "stems": ["vocals", "drums", "bass", "other"],
        "supports_6stem": False,
        "est_vram_gb": 2.5,
        "est_disk_mb": 80,
    },
    {
        "id": "htdemucs_ft",
        "name": "HTDemucs Fine-Tuned (High Quality)",
        "description": "Fine-tuned 4-model ensemble for cleaner separation (~4x slower).",
        "stems": ["vocals", "drums", "bass", "other"],
        "supports_6stem": False,
        "est_vram_gb": 3.2,
        "est_disk_mb": 320,
    },
    {
        "id": "htdemucs_6s",
        "name": "HTDemucs 6-Stem",
        "description": "6-stem separation adding dedicated Guitar and Piano stems.",
        "stems": ["vocals", "drums", "bass", "guitar", "piano", "other"],
        "supports_6stem": True,
        "est_vram_gb": 3.4,
        "est_disk_mb": 100,
    },
]


def _is_model_cached(model_id: str, models_dir: Path) -> bool:
    """Check if Demucs model weights or config exist in local torch/hf caches."""
    hf_cache = Path(os.environ.get("HF_HOME", Path.home() / ".cache" / "huggingface")) / "hub"
    if hf_cache.exists():
        for p in hf_cache.rglob(f"*{model_id}*"):
            if p.exists():
                return True
    if models_dir.exists():
        for p in models_dir.rglob("*.th"):
            if p.is_file() and model_id == "htdemucs":
                return True
    return False


def list_models(models_dir: Path) -> list[ModelInfo]:
    """Return catalog enriched with local offline cache status."""
    result: list[ModelInfo] = []
    for entry in MODEL_CATALOG:
        result.append(
            {
                **entry,
                "cached": _is_model_cached(entry["id"], models_dir),
            }
        )
    return result
