"""SQLite dev database + user store (Milestone 1 local auth mode).

Privacy rule: sensitive IDs are masked in API responses and logs —
masking helpers live here so every caller uses the same format.
"""
from __future__ import annotations

import re
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

import argon2

_HASHER = argon2.PasswordHasher()


def mask_id(value: str | None) -> str:
    """Mask sensitive IDs: keep first 2 / last 2 chars, e.g. 123456789012 -> 12********12."""
    if not value:
        return "****"
    if len(value) <= 4:
        return "*" * len(value)
    return f"{value[:2]}{'*' * (len(value) - 4)}{value[-2:]}"


def create_db(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path)
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE,
                phone TEXT UNIQUE,
                password_hash TEXT NOT NULL,
                preferred_language TEXT NOT NULL DEFAULT 'en',
                local_only INTEGER NOT NULL DEFAULT 1,
                ai_sharing_opt_in INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE IF NOT EXISTS reset_tokens (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users (id)
            );
            """
        )
        conn.commit()
    finally:
        conn.close()


@contextmanager
def get_conn(db_path: Path) -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


class Users:
    def __init__(self, db_path: Path) -> None:
        create_db(db_path)
        self.db_path = db_path

    def _insert_user(self, conn: sqlite3.Connection, email: str | None, phone: str | None, password: str) -> int:
        cur = conn.execute(
            "INSERT INTO users (email, phone, password_hash) VALUES (?, ?, ?)",
            (email, phone, _HASHER.hash(password)),
        )
        return int(cur.lastrowid)

    def register(self, email: str | None, phone: str | None, password: str) -> int:
        with get_conn(self.db_path) as conn:
            if email is None and phone is None:
                raise ValueError("Provide an email or phone to register")
            if email:
                dup = conn.execute("SELECT 1 FROM users WHERE lower(email) = ?", (email.lower(),)).fetchone()
                if dup:
                    raise ValueError("Email already registered. Try to sign in.")
            if phone:
                dup = conn.execute("SELECT 1 FROM users WHERE phone = ?", (phone,)).fetchone()
                if dup:
                    raise ValueError("Phone number already registered. Try to sign in.")
            return self._insert_user(conn, email, phone, password)

    def verify_credentials_detailed(
        self, email: str | None, phone: str | None, password: str
    ) -> tuple[str, int | None]:
        with get_conn(self.db_path) as conn:
            row = None
            if email:
                row = conn.execute("SELECT id FROM users WHERE lower(email) = ?", (email.lower(),)).fetchone()
                if row is None:
                    return ("not_found_email", None)
            elif phone:
                row = conn.execute("SELECT id FROM users WHERE phone = ?", (phone,)).fetchone()
                if row is None:
                    return ("not_found_phone", None)
            else:
                return ("missing_identifier", None)
            user = conn.execute("SELECT password_hash FROM users WHERE id = ?", (row["id"],)).fetchone()
            try:
                _HASHER.verify(user["password_hash"], password)
            except argon2.exceptions.VerifyMismatchError:
                return ("wrong_password", None)
            return ("ok", int(row["id"]))

    def verify_credentials(self, email: str | None, phone: str | None, password: str) -> int | None:
        status, user_id = self.verify_credentials_detailed(email, phone, password)
        return user_id if status == "ok" else None

    def get_public(self, user_id: int) -> dict | None:
        """Public user view — IDs masked per privacy rule."""
        with get_conn(self.db_path) as conn:
            row = conn.execute(
                """SELECT id, email, phone, preferred_language, local_only, ai_sharing_opt_in, created_at
                   FROM users WHERE id = ?""",
                (user_id,),
            ).fetchone()
            if row is None:
                return None
            return {
                "id": row["id"],
                "email": mask_id(row["email"]),
                "phone": mask_id(row["phone"]),
                "preferred_language": row["preferred_language"],
                "local_only": bool(row["local_only"]),
                "ai_sharing_opt_in": bool(row["ai_sharing_opt_in"]),
                "created_at": row["created_at"],
            }

    def set_preferences(self, user_id: int, preferred_language: str, local_only: bool, ai_sharing_opt_in: bool) -> bool:
        with get_conn(self.db_path) as conn:
            cur = conn.execute(
                "UPDATE users SET preferred_language = ?, local_only = ?, ai_sharing_opt_in = ? WHERE id = ?",
                (preferred_language, int(local_only), int(ai_sharing_opt_in), user_id),
            )
            return cur.rowcount > 0


_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_PHONE_RE = re.compile(r"^\+?\d{7,15}$")


def normalize_email(value: str) -> str | None:
    v = value.strip().lower()
    return v if _EMAIL_RE.match(v) else None


def normalize_phone(value: str) -> str | None:
    """Accept digits or E.164-ish; store digits only (10 digits for India, optional +91)."""
    v = re.sub(r"[\s\-()]", "", value.strip())
    digits = v.lstrip("+")
    if _PHONE_RE.match(v) and len(digits) >= 7:
        return v if v.startswith("+") else digits
    return None
