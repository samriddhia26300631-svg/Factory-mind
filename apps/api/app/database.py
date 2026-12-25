from contextlib import contextmanager
from pathlib import Path
from threading import RLock

from sqlalchemy import create_engine, event, select, text
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.models import Base, SchemaVersion


class Database:
    def __init__(self, url: str):
        if not url.startswith("sqlite:"):
            raise ValueError("Phase 3 uses SQLite only")
        if url.startswith("sqlite:///") and ":memory:" not in url:
            Path(url.removeprefix("sqlite:///")).parent.mkdir(parents=True, exist_ok=True)
        options = {"connect_args": {"check_same_thread": False, "timeout": 15}}
        if ":memory:" in url:
            options["poolclass"] = StaticPool
        self.engine = create_engine(url, **options)
        self.lock = RLock()

        @event.listens_for(self.engine, "connect")
        def configure(connection, _):
            cursor = connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.execute("PRAGMA busy_timeout=15000")
            if ":memory:" not in url:
                cursor.execute("PRAGMA journal_mode=WAL")
            cursor.close()

    def initialize(self):
        # Serialize schema initialization across reload/test/CLI processes as well as threads.
        with self.lock, self.engine.connect() as connection:
            connection.exec_driver_sql("BEGIN IMMEDIATE")
            try:
                Base.metadata.create_all(connection)
                versions = list(connection.execute(select(SchemaVersion.version)).scalars())
                if versions and any(value not in {1,2} for value in versions):
                    raise RuntimeError("Unsupported database schema; use a reviewed migration")
                if not versions:
                    connection.execute(SchemaVersion.__table__.insert().values(version=1, description="Phase 3 factory simulation baseline"))
                if 2 not in versions:
                    connection.execute(SchemaVersion.__table__.insert().values(version=2, description="Phase 4 additive read-only AI investigation tables"))
                connection.commit()
            except Exception:
                connection.rollback()
                raise

    @contextmanager
    def read(self):
        with self.lock, Session(self.engine, expire_on_commit=False) as db:
            # SQLite legacy driver mode does not BEGIN on SELECT. Pin a coherent read snapshot.
            db.execute(text("BEGIN"))
            yield db

    @contextmanager
    def write(self):
        with self.lock, Session(self.engine, expire_on_commit=False) as db:
            db.execute(text("BEGIN IMMEDIATE"))
            try:
                yield db
                db.commit()
            except Exception:
                db.rollback()
                raise


