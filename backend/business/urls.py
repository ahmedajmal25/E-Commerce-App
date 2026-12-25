from django.urls import path

from . import customer_views, order_views, report_views, staff_views, stock_views

# Before store/urls.py, because "manage/orders/<number>/<action>" there matches anything.
urlpatterns = [
    path("account/delete", customer_views.DeleteAccountView.as_view()),
    path("invitation", staff_views.InvitationView.as_view()),
    path("invitation/accept", staff_views.AcceptInvitationView.as_view()),
    path("manage/shops", staff_views.ShopsView.as_view()),
    path("manage/staff", staff_views.StaffView.as_view()),
    path("manage/staff/<int:pk>", staff_views.StaffMemberView.as_view()),
    path("manage/staff/invitations/<int:pk>", staff_views.WithdrawInvitationView.as_view()),
    path("manage/customers", customer_views.CustomersView.as_view()),
    path("manage/customers/export", customer_views.CustomersExportView.as_view()),
    path("manage/customers/<int:pk>", customer_views.CustomerView.as_view()),
    path("manage/customers/<int:pk>/export", customer_views.PersonExportView.as_view()),
    path("manage/customers/<int:pk>/erase", customer_views.EraseCustomerView.as_view()),
    path("manage/orders/ship", order_views.ShipManyView.as_view()),
    path("manage/orders/tracking", order_views.TrackingFileView.as_view()),
    path("manage/orders/packing", order_views.PackingListView.as_view()),
    path("manage/orders/by-hand", order_views.OfflineOrderView.as_view()),
    path("manage/orders/by-hand/total", order_views.OfflineTotalView.as_view()),
    path("manage/orders/<str:number>/paid", order_views.PaymentReceivedView.as_view()),
    path("manage/orders/<str:number>/timeline", order_views.TimelineView.as_view()),
    path("manage/orders/<str:number>/notes", order_views.NotesView.as_view()),
    path("manage/orders/<str:number>/notes/<int:pk>", order_views.NoteView.as_view()),
    path("manage/stock", stock_views.StockView.as_view()),
    path("manage/stock/history", stock_views.StockHistoryView.as_view()),
    path("manage/stock/settings", stock_views.StockSettingsView.as_view()),
    path("manage/reports", report_views.ReportView.as_view()),
    path("manage/reports/<str:section>/csv", report_views.ReportExportView.as_view()),
]
