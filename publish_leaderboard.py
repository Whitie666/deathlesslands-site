"""Validate one public server export and update this local static site."""

import argparse
from datetime import datetime
import json
import os
from pathlib import Path
import re
import tempfile


SITE_FILE = Path(__file__).resolve().with_name("leaderboard.json")
MAX_BYTES = 256 * 1024


class InvalidExport(ValueError):
    """A validation message safe to display without echoing source data."""


def require(condition, message):
    if not condition:
        raise InvalidExport(message)


def unique_fields(pairs):
    obj = dict(pairs)
    require(len(obj) == len(pairs), "Duplicate JSON fields.")
    return obj


def public_name(value, limit):
    return (isinstance(value, str) and 0 < len(value) <= limit
            and any(c.isalpha() for c in value)
            and all(c.isalnum() or c in " ._'-" for c in value)
            and not re.search(r"\d{16,}|[0-9a-fA-F]{32}", value.replace("-", "")))


def snapshot(source):
    with source.open("rb") as stream:
        raw = stream.read(MAX_BYTES + 1)
    require(len(raw) <= MAX_BYTES, "Export too large.")
    data = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_fields)
    require(isinstance(data, dict) and data.keys() == {"version", "server", "updatedUtc", "rows"}
            and type(data["version"]) is int and data["version"] == 1, "Expected a public v1 export.")
    require(public_name(data["server"], 48), "Invalid server name.")
    stamp = data["updatedUtc"]
    require(isinstance(stamp, str) and re.fullmatch(
        r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z", stamp), "Expected a UTC timestamp.")
    datetime.fromisoformat(stamp[:-1])
    rows = data["rows"]
    require(isinstance(rows, list) and len(rows) <= 100, "Invalid leaderboard size.")
    previous = None
    for row in rows:
        require(isinstance(row, dict) and row.keys() == {
            "character", "account", "level", "xp", "weapon", "fallen"
        }, "Private or unexpected ranking fields.")
        require(public_name(row["character"], 24) and public_name(row["account"], 24),
                "Invalid public display name.")
        weapon = row["weapon"]
        require(isinstance(weapon, str) and len(weapon) <= 48
                and re.fullmatch(r"[a-zA-Z]+(?: \+ [a-zA-Z]+)?", weapon), "Invalid weapon.")
        level, xp = row["level"], row["xp"]
        require(type(level) is int and 1 <= level <= 2**31 - 1
                and type(xp) is int and 0 <= xp <= 2**53 - 1
                and type(row["fallen"]) is bool, "Invalid ranking values.")
        require(previous is None or previous >= (level, xp), "Unexpected ranking order.")
        previous = level, xp
    return (json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n").encode()


def publish(source, check):
    require(source.name == SITE_FILE.name and not str(source).startswith(("//", "\\\\")),
            "Select a local public leaderboard.json export.")
    require(source.is_file() and not source.is_symlink(), "Select a regular export file.")
    require(not SITE_FILE.is_symlink() and (not SITE_FILE.exists() or not source.samefile(SITE_FILE)),
            "Select a separate server export and a regular website destination.")
    content = snapshot(source)
    if check:
        return "Valid public leaderboard. No files written."
    if SITE_FILE.exists() and SITE_FILE.stat().st_size == len(content) and SITE_FILE.read_bytes() == content:
        return "Leaderboard unchanged."
    out = tempfile.NamedTemporaryFile(dir=SITE_FILE.parent, prefix=".leaderboard-", delete=False)
    temp = Path(out.name)
    try:
        with out:
            out.write(content)
        temp.chmod(0o644)
        os.replace(temp, SITE_FILE)
    finally:
        temp.unlink(missing_ok=True)
    return "Updated local leaderboard.json."


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path, help="Local public leaderboard.json from the game server")
    parser.add_argument("--check", action="store_true", help="Validate without changing the site")
    args = parser.parse_args()
    try:
        print(publish(args.export, args.check))
    except InvalidExport as error:
        parser.exit(1, f"Could not publish. {error}\n")
    except (OSError, ValueError, RecursionError):
        parser.exit(1, "Could not publish. Check the public v1 export and local file permissions.\n")
