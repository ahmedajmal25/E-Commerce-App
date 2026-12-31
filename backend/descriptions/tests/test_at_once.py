"""Real requests at the same time. They need a database that several can use, so
they run on Postgres, as on GitHub, and are skipped on SQLite."""

import threading
from unittest import skipUnless

from django.db import connection
from django.test import TransactionTestCase, override_settings

from accounts.models import User
from descriptions import limits
from descriptions.drafting import AlreadyWriting, start
from descriptions.models import DailyUse, DescriptionDraft
from store.models import Category, Product, Shop


@skipUnless(connection.vendor == "postgresql", "Needs Postgres.")
class AtOnceTests(TransactionTestCase):
    def shop_with_product(self, slug):
        owner = User.objects.create_user(f"{slug}@example.test", "correct-horse-9")
        shop = Shop.objects.create(name=slug, slug=slug, owner=owner)
        category = Category.objects.create(shop=shop, name="Books")
        return shop, Product.objects.create(shop=shop, category=category, sku="1", name="Book", price=10)

    def at_once(self, *actions):
        """What each action raised, or None. All of them start together."""
        barrier, results = threading.Barrier(len(actions)), [None] * len(actions)

        def work(place, action):
            try:
                barrier.wait(timeout=10)
                action()
            except Exception as error:
                results[place] = type(error)
            finally:
                connection.close()

        threads = [threading.Thread(target=work, args=pair) for pair in enumerate(actions)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(timeout=30)
        return results

    @override_settings(AI_REQUESTS_PER_DAY=5)
    def test_nobody_gets_past_the_sites_limit(self):
        results = self.at_once(*[limits.take] * 12)
        self.assertEqual((results.count(None), results.count(limits.LimitReached)), (5, 7))
        self.assertEqual(DailyUse.objects.get().used, 5)

    @override_settings(AI_REQUESTS_PER_DAY=3)
    def test_different_shops_share_the_sites_limit(self):
        pairs = [self.shop_with_product(f"shop-{n}") for n in range(8)]
        results = self.at_once(*[lambda pair=pair: start(*pair) for pair in pairs])
        self.assertEqual((results.count(None), results.count(limits.LimitReached)), (3, 5))
        self.assertEqual(DescriptionDraft.objects.count(), 3)
        self.assertEqual(DailyUse.objects.exclude(shop=None).count(), 3)

    def test_two_clicks_write_one_draft(self):
        pair = self.shop_with_product("shop")
        results = self.at_once(*[lambda: start(*pair)] * 6)
        self.assertEqual((results.count(None), results.count(AlreadyWriting)), (1, 5))
        self.assertEqual(sorted(DailyUse.objects.values_list("used", flat=True)), [1, 1])
