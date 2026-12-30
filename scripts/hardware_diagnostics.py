"""
SONORA AI — Hardware & Environment Diagnostics Script (Phase 1)
Checks Python, OS, CPU, RAM, NVIDIA GPU/CUDA, PyTorch, FFmpeg, Node.js, and Git.
"""

import json
import os
import platform
import shutil
import subprocess
import sys
from pathlib import Path


def run_cmd(cmd: list[str]) -> tuple[bool, str]:
    """Run a command and return (success, first_line_or_error)."""
    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        output = (proc.stdout or proc.stderr or "").strip()
        first_line = output.splitlines()[0] if output else ""
        return proc.returncode == 0, first_line
    except FileNotFoundError:
        return False, "Not found on PATH"
    except Exception as exc:
        return False, str(exc)


def check_system() -> dict:
    info = {
        "os": f"{platform.system()} {platform.release()} ({platform.machine()})",
        "python_version": sys.version.split()[0],
        "python_executable": sys.executable,
        "cpu_count_logical": os.cpu_count(),
    }
    try:
        import psutil

        vm = psutil.virtual_memory()
        info["ram_total_gb"] = round(vm.total / (1024**3), 2)
        info["ram_available_gb"] = round(vm.available / (1024**3), 2)
    except ImportError:
        info["ram_total_gb"] = "psutil not installed"
    return info


def check_gpu_and_torch() -> dict:
    result = {
        "torch_installed": False,
        "torch_version": None,
        "cuda_available": False,
        "cuda_version": None,
        "gpu_name": None,
        "gpu_vram_gb": None,
        "fp16_supported": False,
    }
    try:
        import torch

        result["torch_installed"] = True
        result["torch_version"] = torch.__version__
        result["cuda_available"] = torch.cuda.is_available()
        result["cuda_version"] = torch.version.cuda
        if torch.cuda.is_available():
            props = torch.cuda.get_device_properties(0)
            result["gpu_name"] = props.name
            result["gpu_vram_gb"] = round(props.total_memory / (1024**3), 2)
            # Ada Lovelace / Ampere / Turing (compute capability >= 7.0)
            result["fp16_supported"] = props.major >= 7
    except ImportError:
        pass
    return result


def find_ffmpeg_bin() -> str | None:
    """Locate ffmpeg/ffprobe in backend/bin, on PATH, or in %LOCALAPPDATA%\\ffmpeg."""
    local_bin = Path(__file__).resolve().parent.parent / "backend" / "bin"
    if (local_bin / "ffmpeg.exe").exists():
        return str(local_bin)
    on_path = shutil.which("ffmpeg")
    if on_path:
        return str(Path(on_path).parent)
    local_app = os.environ.get("LOCALAPPDATA")
    if local_app:
        ff_root = Path(local_app) / "ffmpeg"
        if ff_root.exists():
            for exe in ff_root.rglob("ffmpeg.exe"):
                return str(exe.parent)
    return None


def check_tools() -> dict:
    tools = {}
    ffmpeg_bin = find_ffmpeg_bin()
    for name, args in [
        ("ffmpeg", ["ffmpeg", "-version"]),
        ("ffprobe", ["ffprobe", "-version"]),
        ("git", ["git", "--version"]),
        ("node", ["node", "--version"]),
        ("npm", ["npm.cmd", "--version"] if os.name == "nt" else ["npm", "--version"]),
    ]:
        cmd = list(args)
        if name in ("ffmpeg", "ffprobe") and ffmpeg_bin:
            candidate = Path(ffmpeg_bin) / f"{name}.exe"
            if candidate.exists():
                cmd[0] = str(candidate)
        ok, out = run_cmd(cmd)
        tools[name] = {
            "available": ok,
            "path": shutil.which(cmd[0]) or (cmd[0] if Path(cmd[0]).exists() else None),
            "version": out,
        }
    return tools


def main() -> int:
    report = {
        "project_root": str(Path(__file__).resolve().parent.parent),
        "system": check_system(),
        "gpu_and_torch": check_gpu_and_torch(),
        "tools": check_tools(),
    }
    print(json.dumps(report, indent=2))

    torch_ok = report["gpu_and_torch"]["torch_installed"]
    cuda_ok = report["gpu_and_torch"]["cuda_available"]
    ffmpeg_ok = report["tools"]["ffmpeg"]["available"]

    print("\n--- Summary ---")
    print(f"Python : {report['system']['python_version']} ({report['system']['python_executable']})")
    print(f"PyTorch: {'OK (' + str(report['gpu_and_torch']['torch_version']) + ')' if torch_ok else 'MISSING'}")
    print(f"CUDA   : {'OK (' + str(report['gpu_and_torch']['gpu_name']) + ')' if cuda_ok else 'UNAVAILABLE (CPU fallback only)'}")
    print(f"FFmpeg : {'OK' if ffmpeg_ok else 'MISSING'}")

    return 0 if (torch_ok and ffmpeg_ok) else 1


if __name__ == "__main__":
    raise SystemExit(main())
