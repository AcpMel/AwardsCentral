
from rest_framework.exceptions import AuthenticationFailed

from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from .models import Customer


# =====================================================
# CUSTOMER ACCESS TOKEN
# =====================================================

class CustomerAccessToken(AccessToken):
    """
    Access token exclusively for customer accounts.

    Administrator access tokens use:
        access

    Customer access tokens use:
        customer_access
    """

    token_type = "customer_access"


# =====================================================
# CUSTOMER REFRESH TOKEN
# =====================================================

class CustomerRefreshToken(RefreshToken):
    """
    Refresh token exclusively for customer accounts.
    """

    token_type = "customer_refresh"

    access_token_class = CustomerAccessToken

    @classmethod
    def for_customer(cls, customer):
        """
        Generate a refresh token for a Customer instance.
        """

        token = cls()

        token["customer_id"] = str(customer.pk)
        token["email"] = customer.email

        return token


# =====================================================
# CUSTOMER JWT AUTHENTICATION
# =====================================================

class CustomerJWTAuthentication(JWTAuthentication):
    """
    Authenticates customer access tokens against accounts_customer.

    This authentication class:

    1. Accepts only customer_access tokens.
    2. Rejects administrator access tokens.
    3. Retrieves customers from the Customer model.
    4. Never resolves customers through AUTH_USER_MODEL.
    """

    def get_validated_token(self, raw_token):
        try:
            return CustomerAccessToken(raw_token)

        except TokenError as error:
            raise InvalidToken(
                f"Invalid customer access token: {str(error)}"
            )

    def get_user(self, validated_token):
        customer_id = validated_token.get("customer_id")

        if not customer_id:
            raise AuthenticationFailed(
                "Customer token does not contain a customer ID."
            )

        try:
            customer = Customer.objects.get(
                pk=customer_id,
                is_active=True,
            )

        except (
            Customer.DoesNotExist,
            ValueError,
            TypeError,
        ):
            raise AuthenticationFailed(
                "Customer account does not exist or is inactive."
            )

        return customer
