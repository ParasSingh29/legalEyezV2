"""Opt-in per-user encrypted vault (AES-256-GCM envelope encryption).

Design:
- Uses a 32-byte master key from env var VAULT_MASTER_KEY (base64 encoded).
- Each saved record gets a fresh random 256-bit Data Encryption Key (DEK).
- Payload (Service 1 JSON or Service 2 blob + metadata) is encrypted with AES-256-GCM using the DEK.
- The DEK itself is wrapped (encrypted) with AES-256-GCM using VAULT_MASTER_KEY.
- Stored in SQLite strictly scoped by authenticated user_id.
- Permanent delete removes the entire row (DB metadata + encrypted blob).
- If VAULT_MASTER_KEY is not configured, fail gracefully with RuntimeError (HTTP 503).
"""
from __future__ import annotations

import base64
import json
import os
import sqlite3
from pathlib import Path
from typing import Any

from cryptography.hazmat.primitives.ciphers.aead import AESGCM


def _load_master_key() -> bytes:
    raw = os.getenv("VAULT_MASTER_KEY", "").strip()
    if not raw:
        raise RuntimeError(
            "VAULT_MASTER_KEY is not configured in .env (expected base64-encoded 32-byte key)."
        )
    try:
        key = base64.b64decode(raw, validate=True)
    except Exception as exc:
        raise RuntimeError("VAULT_MASTER_KEY must be valid base64.") from exc
    if len(key) != 32:
        raise RuntimeError("VAULT_MASTER_KEY must decode to exactly 32 bytes (256-bit AES key).")
    return key


def _init_table(db_path: Path) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS encrypted_vault (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                service TEXT NOT NULL,
                label TEXT NOT NULL,
                content_type TEXT NOT NULL DEFAULT 'application/json',
                wrapped_dek BLOB NOT NULL,
                dek_nonce BLOB NOT NULL,
                ciphertext BLOB NOT NULL,
                data_nonce BLOB NOT NULL,
                blob_ciphertext BLOB,
                blob_nonce BLOB,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
            """
        )
        conn.execute("CREATE INDEX IF NOT EXISTS idx_vault_user ON encrypted_vault (user_id)")
        conn.commit()
    finally:
        conn.close()


def _encrypt_envelope(
    payload_bytes: bytes,
    blob_bytes: bytes | None = None,
) -> tuple[bytes, bytes, bytes, bytes, bytes | None, bytes | None]:
    master_key = _load_master_key()
    dek = os.urandom(32)

    dek_nonce = os.urandom(12)
    wrapped_dek = AESGCM(master_key).encrypt(dek_nonce, dek, None)

    data_nonce = os.urandom(12)
    ciphertext = AESGCM(dek).encrypt(data_nonce, payload_bytes, None)

    blob_ciphertext: bytes | None = None
    blob_nonce: bytes | None = None
    if blob_bytes is not None:
        blob_nonce = os.urandom(12)
        blob_ciphertext = AESGCM(dek).encrypt(blob_nonce, blob_bytes, None)

    return wrapped_dek, dek_nonce, ciphertext, data_nonce, blob_ciphertext, blob_nonce


def _decrypt_envelope(
    wrapped_dek: bytes,
    dek_nonce: bytes,
    ciphertext: bytes,
    data_nonce: bytes,
    blob_ciphertext: bytes | None,
    blob_nonce: bytes | None,
) -> tuple[bytes, bytes | None]:
    master_key = _load_master_key()
    dek = AESGCM(master_key).decrypt(dek_nonce, wrapped_dek, None)
    payload = AESGCM(dek).decrypt(data_nonce, ciphertext, None)
    blob = None
    if blob_ciphertext is not None and blob_nonce is not None:
        blob = AESGCM(dek).decrypt(blob_nonce, blob_ciphertext, None)
    return payload, blob


class EncryptedVault:
    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        _init_table(db_path)

    def save_record(
        self,
        *,
        user_id: int,
        service: str,
        label: str,
        metadata: dict[str, Any],
        blob_bytes: bytes | None = None,
        content_type: str = "application/json",
    ) -> int:
        payload_bytes = json.dumps(metadata, ensure_ascii=False).encode("utf-8")
        wrapped_dek, dek_nonce, ciphertext, data_nonce, blob_ct, blob_nonce = _encrypt_envelope(
            payload_bytes, blob_bytes
        )
        conn = sqlite3.connect(self.db_path)
        try:
            cur = conn.execute(
                """
                INSERT INTO encrypted_vault
                    (user_id, service, label, content_type, wrapped_dek, dek_nonce, ciphertext, data_nonce, blob_ciphertext, blob_nonce)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (user_id, service, label[:120], content_type, wrapped_dek, dek_nonce, ciphertext, data_nonce, blob_ct, blob_nonce),
            )
            conn.commit()
            return int(cur.lastrowid)
        finally:
            conn.close()

    def list_records(self, user_id: int) -> list[dict[str, Any]]:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        try:
            rows = conn.execute(
                """
                SELECT id, service, label, content_type, (blob_ciphertext IS NOT NULL) AS has_blob, created_at
                FROM encrypted_vault
                WHERE user_id = ?
                ORDER BY id DESC
                """,
                (user_id,),
            ).fetchall()
            return [dict(r) for r in rows]
        finally:
            conn.close()

    def get_record(self, user_id: int, record_id: int) -> dict[str, Any] | None:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        try:
            row = conn.execute(
                "SELECT * FROM encrypted_vault WHERE id = ? AND user_id = ?",
                (record_id, user_id),
            ).fetchone()
            if row is None:
                return None
            payload, blob = _decrypt_envelope(
                row["wrapped_dek"],
                row["dek_nonce"],
                row["ciphertext"],
                row["data_nonce"],
                row["blob_ciphertext"],
                row["blob_nonce"],
            )
            return {
                "id": row["id"],
                "service": row["service"],
                "label": row["label"],
                "content_type": row["content_type"],
                "created_at": row["created_at"],
                "metadata": json.loads(payload.decode("utf-8")),
                "has_blob": blob is not None,
                "blob_base64": base64.b64encode(blob).decode("ascii") if blob is not None else None,
            }
        finally:
            conn.close()

    def delete_record(self, user_id: int, record_id: int) -> bool:
        """Permanently delete both DB record and encrypted blob bytes."""
        conn = sqlite3.connect(self.db_path)
        try:
            cur = conn.execute(
                "DELETE FROM encrypted_vault WHERE id = ? AND user_id = ?",
                (record_id, user_id),
            )
            conn.commit()
            return cur.rowcount > 0
        finally:
            conn.close()
