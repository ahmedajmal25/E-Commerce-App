from django.urls import path

from . import manage_views, views

urlpatterns = [
    path("checkout/legal", views.CheckoutInfoView.as_view()),
    path("legal/<str:kind>", views.LegalPageView.as_view()),
    path("orders/<str:number>/aftersales", views.OrderAftersalesView.as_view()),
    path("orders/<str:number>/returns", views.OrderReturnsView.as_view()),
    path("orders/<str:number>/documents/<str:document>", views.OrderDocumentView.as_view()),
    path("manage/cross-border", manage_views.CrossBorderView.as_view()),
    path("manage/seller", manage_views.SellerView.as_view()),
    path("manage/orders/<str:number>/aftersales", manage_views.OrderAftersalesView.as_view()),
    path("manage/orders/<str:number>/refund", manage_views.OrderRefundView.as_view()),
    path("manage/documents/export", manage_views.ExportView.as_view()),
    path("manage/documents/<int:pk>", manage_views.DocumentView.as_view()),
    path("manage/returns", manage_views.ReturnsView.as_view()),
    path("manage/returns/<int:pk>/<str:action>", manage_views.ReturnActionView.as_view()),
    path("manage/legal", manage_views.LegalTextsView.as_view()),
    path("manage/legal/<str:kind>", manage_views.LegalTextView.as_view()),
]
