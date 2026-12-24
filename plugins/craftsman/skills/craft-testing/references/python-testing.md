# Python Backend Testing

The same rules as TypeScript: a real database, isolated per test, the real app driven by a real
request, synthetic data, and fakes only for third parties (`responses` or `respx`).

## Contents

- [Database and rollback](#database-and-rollback)
- [Driving the app](#driving-the-app)
- [Time](#time)

## Database and rollback

One disposable loopback database per run, built by the real migrations, and a transaction per test
that is rolled back.

```python
# pytest + SQLAlchemy 2 + Alembic: conftest.py
import ipaddress
import os
from urllib.parse import urlsplit

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine
from sqlalchemy.orm import Session


def is_loopback(host: str) -> bool:
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


@pytest.fixture(scope="session")
def engine():
    url = os.environ["TEST_DATABASE_URL"]
    parts = urlsplit(url)
    if (not is_loopback(parts.hostname or "") or parts.query or parts.fragment
            or os.environ.get("TEST_DATABASE_DISPOSABLE") != "1"):
        raise RuntimeError("tests require an owned, disposable loopback database")
    os.environ["DATABASE_URL"] = url  # every variable env.py and the app read: where env.py prefers it, the
    config = Config("alembic.ini")    # migrations would run on that database, past the check above
    config.set_main_option("sqlalchemy.url", url.replace("%", "%%"))  # a % in the password is interpolation
    command.upgrade(config, "head")
    eng = create_engine(url)
    yield eng
    eng.dispose()


@pytest.fixture
def session(engine):
    connection = engine.connect()
    transaction = connection.begin()
    s = Session(bind=connection, join_transaction_mode="create_savepoint")  # commit() stays inside
    yield s
    s.close()
    transaction.rollback()
    connection.close()
```

`parts.query` is refused because a driver can take a different host from the query string.

The fixture sets `DATABASE_URL` when it first runs. That covers an `env.py` that reads the environment
when it is called (tested). It is too late where `env.py` takes the URL from the application's settings
object and that module is imported while pytest collects: make the same check and assignment at the top
of `conftest.py`, above the first application import. An `env.py` that passes its URL to
`set_main_option` itself needs the same `%` doubling, or a `%` in the password stops the run and the
error prints the URL.

## Driving the app

```python
# pytest + httpx: FastAPI or Starlette, no server process
import httpx
import pytest

from app.main import app, get_db


@pytest.fixture
async def client(session):
    app.dependency_overrides[get_db] = lambda: session
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest.mark.anyio
async def test_post_invoice_creates_row(client, session):
    user = make_user(session)

    res = await client.post("/invoices", json={"amount": 250},
                            headers={"authorization": sign_session(user)})

    assert res.status_code == 201
    session.rollback()  # drops anything the handler did not commit, so the next line reads the database
    row = session.get(Invoice, res.json()["id"])
    assert row is not None and row.user_id == user.id and row.amount == 250
```

`ASGITransport` does not run lifespan events; start them in the fixture if the app depends on them.

## Time

```python
# pytest + freezegun
from freezegun import freeze_time


@freeze_time("2026-01-15 12:00:00")
def test_token_expires_after_one_hour():
    token = issue_token()
    with freeze_time("2026-01-15 12:59:59"):
        assert not is_expired(token)  # without this, a token that is always expired passes
    with freeze_time("2026-01-15 13:00:01"):
        assert is_expired(token)
```
