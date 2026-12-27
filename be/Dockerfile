FROM python:3.11-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt .
RUN --mount=type=cache,target=/root/.cache/pip \
    python -m pip install --disable-pip-version-check -r requirements.txt && python -m pip check

COPY alembic.ini .
COPY migrations ./migrations
COPY app ./app
COPY catalog_demo/products.csv ./catalog_demo/products.csv

USER 10001:10001
EXPOSE 1888

CMD ["sh", "-c", "python -m alembic upgrade head && exec python -m uvicorn app.main:app --host 0.0.0.0 --port 1888"]
