from datetime import datetime, timedelta
import secrets
from urllib.parse import urlencode, urlsplit

import httpx
from app.core.config import configs
from app.core.exceptions_handler import AppError, AuthError
from app.model.oauth_ticket import OAuthTicket


class OAuthService:
    def __init__(self, repository, auth_service):
        self.repository = repository
        self.auth_service = auth_service

    def settings(self, provider):
        if provider not in {"google", "facebook"}:
            raise AppError(404, "OAUTH_PROVIDER", "Unknown OAuth provider")
        prefix = provider.upper()
        client_id = getattr(configs, prefix + "_CLIENT_ID")
        secret = getattr(configs, prefix + "_CLIENT_SECRET")
        callback = getattr(configs, prefix + "_REDIRECT_URI")
        frontend = configs.OAUTH_FRONTEND_CALLBACK_URL
        urls = [urlsplit(callback), urlsplit(frontend)]
        valid_urls = all(u.netloc and not u.fragment and not u.query and (
            u.scheme == "https" or (u.scheme == "http" and u.hostname in {"localhost", "127.0.0.1"})
        ) for u in urls)
        if not (client_id and secret and configs.SECRET_KEY and valid_urls
                and (provider != "facebook" or configs.FACEBOOK_GRAPH_VERSION)):
            raise AppError(503, "OAUTH_NOT_CONFIGURED", "OAuth provider is not configured")
        return client_id, secret, callback

    def start(self, provider):
        client_id, _, callback = self.settings(provider)
        state = secrets.token_urlsafe(32)
        self.repository.save_ticket(OAuthTicket(id=state, provider=provider, kind="state",
            expires_at=datetime.utcnow() + timedelta(minutes=5)))
        if provider == "google":
            endpoint = "https://accounts.google.com/o/oauth2/v2/auth"
            scope = "openid email profile"
        else:
            endpoint = f"https://www.facebook.com/{configs.FACEBOOK_GRAPH_VERSION}/dialog/oauth"
            scope = "public_profile,email"
        return endpoint + "?" + urlencode(dict(client_id=client_id, redirect_uri=callback,
            response_type="code", scope=scope, state=state)), state

    def finish(self, provider, state, cookie, code, error):
        self.settings(provider)
        if not state or not cookie or not secrets.compare_digest(state, cookie):
            raise AuthError("Invalid OAuth state")
        if self.repository.consume(state, provider, "state") is None:
            raise AuthError("Invalid or expired OAuth state")
        if error:
            return configs.OAUTH_FRONTEND_CALLBACK_URL + "#" + urlencode({"error": "access_denied" if error == "access_denied" else "oauth_failed"})
        if not code:
            raise AuthError("Missing OAuth authorization code")
        profile = self.fetch_profile(provider, code)
        subject = profile.get("sub" if provider == "google" else "id")
        if not isinstance(subject, str) or not subject.strip():
            raise AuthError("Invalid OAuth profile")
        # Identity is provider + subject, never email. Existing profiles stay intact.
        user = self.repository.get_or_create_user(provider, subject, profile)
        grant = secrets.token_urlsafe(32)
        self.repository.save_ticket(OAuthTicket(id=grant, provider=provider, kind="grant",
            user_id=user.id, expires_at=datetime.utcnow() + timedelta(seconds=60)))
        return configs.OAUTH_FRONTEND_CALLBACK_URL + "#" + urlencode({"code": grant, "provider": provider})

    def exchange(self, provider, code, remember_me=False):
        self.settings(provider)
        ticket = self.repository.consume(code, provider, "grant")
        if ticket is None:
            raise AuthError("Invalid or expired OAuth exchange code")
        user = self.auth_service.user_repository.read_by_id(ticket.user_id)
        return self.auth_service._create_auth_response(user, remember_me)

    def fetch_profile(self, provider, code):
        client_id, secret, callback = self.settings(provider)
        base = f"https://graph.facebook.com/{configs.FACEBOOK_GRAPH_VERSION}"
        token_url = "https://oauth2.googleapis.com/token" if provider == "google" else base + "/oauth/access_token"
        profile_url = "https://openidconnect.googleapis.com/v1/userinfo" if provider == "google" else base + "/me"
        try:
            with httpx.Client(timeout=10, follow_redirects=False) as client:
                response = client.post(token_url, data=dict(client_id=client_id,
                    client_secret=secret, redirect_uri=callback, code=code, grant_type="authorization_code"))
                response.raise_for_status()
                access_token = response.json()["access_token"]
                response = client.get(profile_url, headers={"Authorization": f"Bearer {access_token}"},
                    params=None if provider == "google" else {"fields": "id,name,email"})
                response.raise_for_status()
                profile = response.json()
                if not isinstance(profile, dict):
                    raise ValueError()
                return profile
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            raise AppError(502, "OAUTH_PROVIDER_FAILED", "OAuth provider request failed") from None
