import json

from django.core.management.base import BaseCommand, CommandError

from descriptions import ai, evals


class Command(BaseCommand):
    help = "Try a prompt on the test products in evals/descriptions/. See the README there."

    def add_arguments(self, parser):
        parser.add_argument("step", choices=["run", "mark", "report"])
        parser.add_argument("prompt", nargs="?", default="write-v1", help="Such as write-v1.")

    def handle(self, *args, step, prompt, **options):
        try:
            self.products = evals.load_products(evals.FOLDER / "products.json")
            getattr(self, step)(prompt)
        except evals.EvalError as error:
            raise CommandError(str(error)) from error

    def ask(self, question):
        return input(question).strip().lower()

    def run(self, version):
        """The only step that calls the real API, and only after a "yes"."""
        if not ai.is_on():
            raise CommandError("Set AI_API_KEY in backend/.env first.")
        if not version.startswith("write-"):
            raise CommandError("Choose a prompt that writes, such as write-v1.")
        try:
            saved = evals.open_results(version)
        except (OSError, ValueError) as error:
            raise CommandError(f"There is no prompt called {version}.") from error
        work = evals.to_do(self.products, saved)
        if not work:
            self.stdout.write("Everything is done already. Next: mark, then report.")
            return
        plan = evals.estimate(work, version)
        setup = saved["setup"]
        cost = "unknown: add the models to prices.json" if plan["cost"] is None else f"about ${plan['cost']:.4f}"
        minutes = max(plan["writes"], plan["checks"]) * evals.SECONDS_BETWEEN / 60
        self.stdout.write(
            f"{len(work)} of {len(self.products)} products are left for {version}.\n"
            f"  {setup['write_model']}: {plan['writes']} requests\n"
            f"  {setup['check_model']}: up to {plan['checks']} requests\n"
            f"  sent to {setup['provider']}, at least {minutes:.0f} minutes\n"
            f"  Cost at list price: {cost}. Free within a free plan's limits. Retries come on top."
        )
        if self.ask('Type "yes" to call the real API: ') != "yes":
            self.stdout.write("Stopped. Nothing was sent.")
            return
        again = f"The results so far are saved. Go on later with: manage.py eval_descriptions run {version}"
        try:
            evals.run(version, self.products, saved, self.stdout.write)
        except ai.AiError as error:
            wait = f" It asks to wait {error.retry_after:.0f} seconds." if error.retry_after else ""
            raise CommandError(f"The AI service can't go on: {error}.{wait}\n{again}") from error
        except KeyboardInterrupt:
            raise CommandError(f"Stopped.\n{again}") from None
        self.stdout.write(f"Saved in {evals.results_path(version)}. Next: mark, then report.")

    def mark(self, version):
        saved = evals.load_results(version)
        texts = [r for r in saved["results"].values() if r["text"] and not r["human"]] if saved else []
        if not texts:
            self.stdout.write("There is nothing to mark.")
            return
        # The model's verdict isn't shown, so that it can't influence yours.
        self.stdout.write("Bad means: it says something the facts don't support.")
        for place, result in enumerate(texts, 1):
            facts = json.dumps(evals.facts_of(result["product"]), ensure_ascii=False)
            self.stdout.write(f"\n{place}/{len(texts)} {facts}\n\n{result['text']}\n")
            answer = ""
            while answer not in {"g", "b", "s", "q"}:
                answer = self.ask("(g)ood, (b)ad, (s)kip or (q)uit? ")
            if answer == "q":
                return
            if answer != "s":
                result["human"] = "good" if answer == "g" else "bad"
                evals.save_json(evals.results_path(version), saved)

    def report(self, _version):
        data = evals.report(self.products)
        if not data:
            self.stdout.write("There are no results yet, so no report was made.")
            return
        evals.save_json(evals.FOLDER / "report.json", data)
        text = evals.as_markdown(data)
        (evals.FOLDER / "report.md").write_text(text, encoding="utf-8")
        self.stdout.write(text)
