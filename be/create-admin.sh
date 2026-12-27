#!/usr/bin/env bash
# Tạo tài khoản admin trên VPS. Email đã có thì đặt lại mật khẩu và nâng lên admin.
# Cách dùng: bash create-admin.sh EMAIL MAT_KHAU
# Repo này công khai: không ghi mật khẩu thật vào file.
set -euo pipefail

if [ $# -ne 2 ]; then
  echo "Cách dùng: bash $0 EMAIL MAT_KHAU" >&2
  exit 1
fi

cd "$HOME/CycleGo-Nextjs-FastAPI"

docker compose --env-file be/.env exec -T \
  -e ADMIN_EMAIL="$1" -e ADMIN_PASSWORD="$2" backend python - <<'PY'
import os
import sys
from datetime import datetime

from pydantic import ValidationError
from sqlalchemy import create_engine, delete, func, select
from sqlalchemy.orm import Session

from app.core.config import configs
from app.core.security import get_password_hash
from app.model import shop  # noqa: F401 -- register foreign-key targets
from app.model.auth_session import AuthSession
from app.model.user import User
from app.schema.auth_schema import SignIn

try:
    account = SignIn(email=os.environ["ADMIN_EMAIL"], password=os.environ["ADMIN_PASSWORD"])
except ValidationError as error:
    sys.exit("\n".join(f"{e['loc'][0]}: {e['msg']}" for e in error.errors()))

email = account.email.strip().lower()
with Session(create_engine(configs.DATABASE_URI)) as session, session.begin():
    user = session.scalar(
        select(User)
        .where(User.auth_provider == "local", func.lower(func.btrim(User.email)) == email)
        .with_for_update()
    )
    if user is None:
        user = User(email=email, full_name="Admin")
        session.add(user)
    user.password = get_password_hash(account.password)
    user.role = "admin"
    user.email_verified_at = user.email_verified_at or datetime.utcnow()
    session.flush()
    # Old sessions keep their old role, so sign them out.
    session.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
print(f"Xong. Admin: {email}")
PY
