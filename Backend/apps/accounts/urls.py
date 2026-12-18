
from django.urls import path, include

from .views import (
    RegisterView,
    CustomerLoginView,
    CustomerTokenRefreshView,
    CustomerProfileView,
    ChangePasswordView,
    CustomerAccountListView,
    AdminUserAccessUpdateView,
    CustomerListView,
    MyPermissionsView,
    AdminLoginView,
    AdminSignupView,
    CustomerGoogleAuthView,
    AdminGoogleAuthView,
    CustomerPasswordResetRequestView,
    CustomerPasswordResetVerifyView,
    CustomerPasswordResetConfirmView,
    AdminPasswordResetRequestView,
    AdminPasswordResetVerifyView,
    AdminPasswordResetConfirmView,
    AdminUserSuperuserUpdateView
)


urlpatterns = [

#E-COMMERCE URLS
    # ================================================
    # CUSTOMER AUTHENTICATION
    # ================================================

    path("signup/",RegisterView.as_view(),name="signup"),

    path("login/",CustomerLoginView.as_view(),name="login"),

    path("token/refresh/",CustomerTokenRefreshView.as_view(),name="token_refresh"),

    # ================================================
    # CUSTOMER PROFILE
    # ================================================

    path("profile/",CustomerProfileView.as_view(),name="profile"),

    # ================================================
    # E-COMMERCE CUSTOMER MANAGEMENT
    # ================================================

    path("customers/", CustomerListView.as_view(), name="customer-list"),

    # ================================================
    # CUSTOMER PASSWORD
    # ================================================

    path("change-password/", ChangePasswordView.as_view(), name="change_password"),
    path("forgot-password/request/", CustomerPasswordResetRequestView.as_view(), name="customer-forgot-password-request"),
    path("forgot-password/verify/", CustomerPasswordResetVerifyView.as_view(), name="customer-forgot-password-verify"),
    path("forgot-password/reset/", CustomerPasswordResetConfirmView.as_view(), name="customer-forgot-password-reset",),




#ADMIN URLS
    # ================================================
    # ADMIN PROFILES
    # ================================================
    path("profiles/", CustomerAccountListView.as_view(), name="profiles"),
    path("profiles/<int:pk>/access/",AdminUserAccessUpdateView.as_view(), name="profile-access"),


    # ================================================
    # ADMIN RBAC PERMISSIONS
    # ================================================
    path("rbac/me/permissions/",MyPermissionsView.as_view(),name="my-permissions"),
    path("rbac/",include("apps.accounts.rbac_urls")),

    # ================================================
    # ADMIN AUTHENTICATIONS
    # ================================================
    path("admin/login/", AdminLoginView.as_view(), name="admin-login"),
    path("admin/signup/", AdminSignupView.as_view(), name="admin-signup"),
    path("google/", CustomerGoogleAuthView.as_view(), name="customer-google-auth"),
    path("admin/google/", AdminGoogleAuthView.as_view(), name="admin-google-auth"),
    path("profiles/<int:pk>/superuser/",AdminUserSuperuserUpdateView.as_view(),name="admin-user-superuser-update",),

    # ================================================
    # ADMIN PASSWORDS
    # ===============================================
    path("admin/forgot-password/request/", AdminPasswordResetRequestView.as_view(), name="admin-forgot-password-request"),
    path("admin/forgot-password/verify/", AdminPasswordResetVerifyView.as_view(), name="admin-forgot-password-verify"),
    path("admin/forgot-password/reset/", AdminPasswordResetConfirmView.as_view(), name="admin-forgot-password-reset"),
]
