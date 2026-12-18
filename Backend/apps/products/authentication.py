
import base64
import json

from rest_framework_simplejwt.authentication import JWTAuthentication


class ProductAdminJWTAuthentication(JWTAuthentication):
    """
    Accept administrator JWT authentication.

    Customer JWTs are treated as anonymous requests so
    public product and category GET endpoints can work.
    """

    CUSTOMER_TOKEN_TYPES = {
        "customer_access",
        "customer_refresh",
    }

    def get_token_type(self, raw_token):
        try:
            if isinstance(raw_token, bytes):
                raw_token = raw_token.decode("utf-8")

            parts = raw_token.split(".")

            if len(parts) != 3:
                return None

            payload = parts[1]
            padding = "=" * (-len(payload) % 4)

            decoded = base64.urlsafe_b64decode(
                payload + padding
            )

            data = json.loads(decoded.decode("utf-8"))

            return data.get("token_type")

        except (
            ValueError,
            TypeError,
            UnicodeDecodeError,
            json.JSONDecodeError,
        ):
            return None

    def authenticate(self, request):

        header = self.get_header(request)

        if header is None:
            return None

        raw_token = self.get_raw_token(header)

        if raw_token is None:
            return None

        token_type = self.get_token_type(raw_token)

        if token_type in self.CUSTOMER_TOKEN_TYPES:
            return None

        return super().authenticate(request)
