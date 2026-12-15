from pathlib import Path
import ssl

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

from app.core.config import Settings


def test_health_endpoints(client: TestClient):
    r1 = client.get("/health")
    r2 = client.get("/api/health")
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r1.json()["status"] == "ok"
    assert r2.json()["status"] == "ok"


def test_postgres_url_normalization_and_ssl_connect_args():
    # Render external URL keeps strict certificate verification
    s_external = Settings(
        DATABASE_URL="postgres://lifeos:pass%25word@dpg-xyz.oregon-postgres.render.com/lifeos_ai?sslmode=require"
    )
    assert s_external.normalized_database_url == (
        "postgresql+pg8000://lifeos:pass%25word@dpg-xyz.oregon-postgres.render.com/lifeos_ai"
    )
    ext_ctx = s_external.database_connect_args.get("ssl_context")
    assert isinstance(ext_ctx, ssl.SSLContext)
    assert ext_ctx.check_hostname is True
    assert ext_ctx.verify_mode == ssl.CERT_REQUIRED

    # Render internal URL (`dpg-*` without FQDN) keeps TLS enabled with self-signed tolerance
    s_internal = Settings(
        DATABASE_URL="postgresql://lifeos:secret@dpg-ctxyz12345-a/lifeos_ai"
    )
    assert s_internal.normalized_database_url == (
        "postgresql+pg8000://lifeos:secret@dpg-ctxyz12345-a/lifeos_ai"
    )
    int_ctx = s_internal.database_connect_args.get("ssl_context")
    assert isinstance(int_ctx, ssl.SSLContext)
    assert int_ctx.check_hostname is False
    assert int_ctx.verify_mode == ssl.CERT_NONE

    # Local PostgreSQL without sslmode uses plain local connection
    s_local = Settings(
        DATABASE_URL="postgresql://postgres:secret@localhost:5432/lifeos_ai"
    )
    assert s_local.normalized_database_url == (
        "postgresql+pg8000://postgres:secret@localhost:5432/lifeos_ai"
    )
    assert s_local.database_connect_args == {}


def test_alembic_migrations_apply_cleanly(tmp_path: Path, monkeypatch):
    db_path = tmp_path / "alembic_verify.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_path}")

    # Clear cached settings so Alembic env.py reads the temporary DATABASE_URL
    from app.core import config as config_mod

    config_mod.get_settings.cache_clear()
    try:
        alembic_cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
        command.upgrade(alembic_cfg, "head")
        assert db_path.exists()
    finally:
        config_mod.get_settings.cache_clear()
