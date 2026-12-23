# XDev invokes this fixed program with a previously verified source and digest.
# Never capture account data, execute shell strings, or overwrite existing tools.
import hashlib
import os
from pathlib import Path
import shutil
import stat
import sys
import tempfile

def activate(source, digest, size):
    if os.geteuid() == 0:
        return "ROOT"
    if shutil.which("xtool"):
        return "EXISTS"
    home = Path.home()
    local = home / ".local"
    destdir = local / "bin"
    for folder in (local, destdir):
        if folder.is_symlink():
            return "UNSAFE"
        folder.mkdir(mode=0o755, exist_ok=True)
        if not folder.is_dir() or folder.stat().st_uid != os.getuid():
            return "UNSAFE"
    dest = destdir / "xtool"
    if os.path.lexists(dest):
        return "EXISTS"
    if size <= 0 or size > 512 * 1024 * 1024:
        return "UNSAFE"
    name = None
    try:
        # lstat + O_NOFOLLOW protects against source replacement by a symlink.
        fd = os.open(source, os.O_RDONLY | os.O_NOFOLLOW)
        with os.fdopen(fd, "rb") as src:
            info = os.fstat(src.fileno())
            if not stat.S_ISREG(info.st_mode) or info.st_size != size:
                return "UNSAFE"
            h = hashlib.sha256()
            with tempfile.NamedTemporaryFile(dir=destdir, prefix=".xdev-xtool-", delete=False) as out:
                name = out.name
                count = 0
                while chunk := src.read(1024 * 1024):
                    count += len(chunk)
                    if count > size:
                        return "UNSAFE"
                    out.write(chunk)
                    h.update(chunk)
                if count != size or h.hexdigest() != digest:
                    return "UNSAFE"
                out.flush()
                os.fchmod(out.fileno(), 0o755)
                os.fsync(out.fileno())
            try:
                os.link(name, dest)
            except FileExistsError:
                return "EXISTS"
        return "INSTALLED"
    finally:
        if name is not None:
            os.unlink(name)

if __name__ == "__main__":
    print(activate(sys.argv[1], sys.argv[2], int(sys.argv[3])))
