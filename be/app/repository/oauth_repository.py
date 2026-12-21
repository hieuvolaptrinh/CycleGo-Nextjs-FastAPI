from datetime import datetime
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError
from app.model.oauth_ticket import OAuthTicket
from app.model.user import User


class OAuthRepository:
    def __init__(self, session_factory):
        self.session_factory = session_factory

    def save_ticket(self, ticket):
        with self.session_factory() as session:
            session.query(OAuthTicket).filter(OAuthTicket.expires_at <= datetime.utcnow()).delete()
            session.add(ticket)
            session.commit()

    def consume(self, ticket_id, provider, kind):
        with self.session_factory() as session:
            # DELETE RETURNING makes redemption single-use across workers.
            row = session.execute(delete(OAuthTicket).where(
                OAuthTicket.id == ticket_id, OAuthTicket.provider == provider,
                OAuthTicket.kind == kind, OAuthTicket.expires_at > datetime.utcnow(),
            ).returning(OAuthTicket.id, OAuthTicket.user_id)).first()
            session.commit()
            return row

    def get_or_create_user(self, provider, subject, profile):
        with self.session_factory() as session:
            def find():
                return session.query(User).filter(User.auth_provider == provider,
                    User.provider_subject == subject).first()
            user = find()
            if user:
                return user
            user = User(auth_provider=provider, provider_subject=subject,
                email=profile.get("email"), full_name=profile.get("name"), role="customer")
            session.add(user)
            try:
                session.commit()
                session.refresh(user)
            except IntegrityError:
                session.rollback()
                user = find()
                if user is None:
                    raise
            return user
