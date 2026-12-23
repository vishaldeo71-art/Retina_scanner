"""Pinned MIT-licensed model: https://huggingface.co/senanurcetin/aptos-retinopathy-grader"""
import hashlib
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.request import urlopen

REV = "4b41fce128ba2db9f0db52682818813a8af23c3e"
ROOT = Path(__file__).resolve().parents[2] / ".weights"
HASHES = (
    "ff56661957df2c142694e3ac718e0d469040572ffb5b7a4d918e0d990f2b5655",
    "a00186d5cc7e77484c92a671cbd452d5c82b483652b46cd0f4c87910f41bf6b6",
    "51ec996b0374366c276c59ceec05ec5837edf8b554e4c84b134cb4d101ed7a0e",
    "1fa374c3fe51a922b9e9eea12f184ee06880ac5b817dea47f517cec65c174a05",
    "b4be10cb8626e3b4ec1e9b5b53ce16736193f9ddeeee19ac93537bbeb2d82b5d",
)


def verified_models():
    ROOT.mkdir(exist_ok=True)
    for index, expected in enumerate(HASHES, 1):
        path = ROOT / f"fold{index}.onnx"
        if path.exists():
            with path.open("rb") as f:
                if hashlib.file_digest(f, "sha256").hexdigest() == expected:
                    yield path
                    continue
        url = f"https://huggingface.co/senanurcetin/aptos-retinopathy-grader/resolve/{REV}/{path.name}"
        with urlopen(url, timeout=45) as response, NamedTemporaryFile(dir=ROOT, delete=False) as dest:
            temp = Path(dest.name)
            digest = hashlib.sha256()
            while block := response.read(262144):
                digest.update(block)
                dest.write(block)
        if digest.hexdigest() != expected:
            temp.unlink()
            raise ValueError(f"Invalid checksum for {path.name}")
        os.replace(temp, path)
        yield path


if __name__ == "__main__":
    for model in verified_models():
        print("Verified", model.name, flush=True)
