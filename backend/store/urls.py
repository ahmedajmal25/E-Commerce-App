from django.urls import path

from . import views

# No trailing slashes: Next.js strips them when it passes requests along.
urlpatterns = [
    path("shop", views.ShopView.as_view()),
    path("categories", views.CategoryListView.as_view()),
    path("products", views.ProductListView.as_view()),
    path("products/<slug:slug>", views.ProductDetailView.as_view()),
    path("products/<slug:slug>/reviews", views.ReviewListView.as_view()),
    path("reviews/<int:pk>", views.ReviewDetailView.as_view()),
    path("cart", views.CartView.as_view()),
    path("cart/items", views.CartItemListView.as_view()),
    path("cart/items/<int:pk>", views.CartItemView.as_view()),
    path("wishlist", views.WishlistView.as_view()),
    path("wishlist/<int:product_id>", views.WishlistItemView.as_view()),
    path("checkout", views.CheckoutView.as_view()),
    path("orders", views.OrderListView.as_view()),
    path("orders/<str:number>", views.OrderDetailView.as_view()),
    path("orders/<str:number>/refresh", views.OrderRefreshView.as_view()),
    path("orders/<str:number>/demo-payment", views.DemoPaymentView.as_view()),
    path("stripe/webhook", views.stripe_webhook),
]
