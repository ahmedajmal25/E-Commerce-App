from django.test import SimpleTestCase

from descriptions import writer

FACTS = {"name": "Tasse", "category": "Küche", "pack_size": "0.5 l"}
TEXTS = {
    "en": "This mug is for the kitchen and for every day. Fill it with tea or coffee and take it to the table. It is easy to hold.",
    "de": "Diese Tasse ist für die Küche und für jeden Tag. Sie passt zu Tee oder Kaffee und steht gern auf dem Tisch. Ein ruhiges Stück für den Morgen.",
    "fr": "Cette tasse est faite pour la cuisine et pour tous les jours. Elle va avec le thé ou le café et reste sur la table. Pour vous, dès le matin.",
    "es": "Esta taza es para la cocina y para todos los días. Va con el té o con el café y se queda en la mesa. Es para tu mañana en casa.",
}


class CheckTests(SimpleTestCase):
    def failed(self, text, language="en", facts=FACTS):
        return {name for name, passed in writer.check(text, facts, language).items() if not passed}

    def test_good_texts(self):
        for language, text in TEXTS.items():
            with self.subTest(language):
                self.assertEqual(self.failed(text, language), set())

    def test_the_wrong_language(self):
        for language in TEXTS:
            for other, text in TEXTS.items():
                if other != language:
                    with self.subTest(wanted=language, got=other):
                        self.assertEqual(self.failed(text, language), {"language"})

    def test_length(self):
        words = TEXTS["en"].split()
        self.assertIn("length", self.failed(" ".join(words[:19])))
        self.assertNotIn("length", self.failed(" ".join(words[:20])))
        self.assertNotIn("length", self.failed(" ".join((words * 3)[:60])))
        self.assertIn("length", self.failed(" ".join((words * 3)[:61])))

    def test_numbers_have_to_be_in_the_facts(self):
        self.assertEqual(self.failed(TEXTS["en"] + " Holds 0,5 l."), set())
        self.assertEqual(self.failed(TEXTS["en"] + " Holds 0.7 l."), {"no_new_number"})
        self.assertEqual(self.failed(TEXTS["en"] + " Holds 5 l."), {"no_new_number"})

    def test_prices(self):
        for price in ("Only €0.5.", "Just 0.5 euros.", "For 0.5 EUR.", "A few cents."):
            with self.subTest(price):
                self.assertEqual(self.failed(f"{TEXTS['en']} {price}"), {"no_price"})
        self.assertEqual(self.failed(TEXTS["en"] + " Holds euro coins.", facts={"name": "Euro coin box"}), set())
        self.assertEqual(self.failed(TEXTS["en"] + " All percent of it."), set())

    def test_markup_and_links(self):
        for extra in ("<script>x</script>", "See www.example.test", "**New**"):
            with self.subTest(extra):
                self.assertEqual(self.failed(f"{TEXTS['en']} {extra}"), {"plain_text"})

    def test_prompts_can_only_come_from_their_folder(self):
        for name in ("../ai", "write-v1.txt", "/etc/passwd"):
            with self.subTest(name), self.assertRaises(ValueError):
                writer.prompt(name)
