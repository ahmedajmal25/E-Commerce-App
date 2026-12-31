"""Tries a prompt on test products and measures the answers.

The files are described in evals/descriptions/README.md. Results are saved after
every request, so a run that stops can go on later where it was.
"""

import hashlib
import json
import os
import time
from pathlib import Path

from django.conf import settings
from django.utils import timezone

from . import ai, writer

FOLDER = settings.BASE_DIR.parent / "evals" / "descriptions"
CHECK_PROMPT = "check-v1"
CODE_CHECKS = ["status", "length", "language", "no_price", "no_new_number", "plain_text"]
FACTS = ["name", "category", "option", "pack_size"]

# Groq's free plan: 10 requests and 8,000 tokens a minute for each model.
SECONDS_BETWEEN = 10  # For requests to the same model.
PATIENCE = 180  # Longer waits mean the day's allowance is gone.
# For the estimate only: what an answer may take, including the thinking before it.
USUAL_OUTPUT = 400

VERDICT = {
    "type": "object",
    "properties": {
        "unsupported_claims": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"quote": {"type": "string"}, "reason": {"type": "string"}},
                "required": ["quote", "reason"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["unsupported_claims"],
    "additionalProperties": False,
}


class EvalError(Exception):
    pass


# --- Files ----------------------------------------------------------------


def load_products(path):
    try:
        rows = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise EvalError(f"Can't read {path}: {error}") from error
    if not isinstance(rows, list) or not rows:
        raise EvalError(f"{path} should be a list of products.")
    seen = set()
    for place, row in enumerate(rows, 1):
        where = f"Product {place} ({row.get('id', 'without an id') if isinstance(row, dict) else row})"
        if not isinstance(row, dict) or not all(isinstance(v, str) for v in row.values()):
            raise EvalError(f"{where}: every value should be text.")
        if unknown := set(row) - {"id", "language", "expect", "note", *FACTS}:
            raise EvalError(f"{where}: unknown field {', '.join(sorted(unknown))}.")
        if missing := {"id", "language", "name", "category", "expect"} - {k for k, v in row.items() if v}:
            raise EvalError(f"{where}: {', '.join(sorted(missing))} is missing.")
        if row["language"] not in writer.IN_ENGLISH:
            raise EvalError(f"{where}: language should be one of {', '.join(writer.IN_ENGLISH)}.")
        if row["expect"] not in {writer.OK, writer.NOT_ENOUGH}:
            raise EvalError(f"{where}: expect should be ok or not_enough_information.")
        if row["id"] in seen:
            raise EvalError(f"{where}: this id is used twice.")
        seen.add(row["id"])
    return rows


def results_path(version):
    return FOLDER / "results" / f"{version}.json"


def fingerprint(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()[:12]


def setup_for(version):
    """What every result in one file has in common."""
    return {
        "prompt_version": version,
        "prompt": fingerprint(writer.prompt(version)),
        "check_prompt_version": CHECK_PROMPT,
        "check_prompt": fingerprint(writer.prompt(CHECK_PROMPT)),
        "provider": ai.provider().name,
        "write_model": settings.AI_WRITE_MODEL,
        "check_model": settings.AI_CHECK_MODEL,
        "reasoning_effort": settings.AI_REASONING_EFFORT,
    }


def load_results(version):
    path = results_path(version)
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def save_json(path, data):
    """All or nothing, so stopping in the middle can't spoil the file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def open_results(version):
    """The saved results of a prompt, or a new, empty file's content."""
    setup = setup_for(version)
    saved = load_results(version)
    if saved and saved["setup"] != setup:
        changed = ", ".join(key for key in setup if saved["setup"].get(key) != setup[key])
        raise EvalError(
            f"The saved results were made with another {changed}. Mixing them would be "
            f"misleading: move {results_path(version)} away, or use a new prompt version."
        )
    return saved or {"setup": setup, "results": {}}


# --- Running --------------------------------------------------------------


def facts_of(product):
    return writer.clean_facts(**{key: product.get(key, "") for key in FACTS})


def to_do(products, saved):
    """[(product, needs writing, may need the model's check)]"""
    work = []
    for product in products:
        result = saved["results"].get(product["id"])
        if not result or result["product"] != product:
            work.append((product, True, True))
        elif result["text"] and result["model_check"] is None:
            work.append((product, False, True))
    return work


def load_prices():
    return json.loads((FOLDER / "prices.json").read_text(encoding="utf-8"))


def cost(model, input_tokens, output_tokens):
    """In US dollars at list price, or None if prices.json doesn't have the model."""
    price = load_prices()["usd_per_million_tokens"].get(model)
    if not price:
        return None
    return (input_tokens * price["input"] + output_tokens * price["output"]) / 1_000_000


def estimate(work, version):
    """{"writes", "checks", "cost" or None}. Four characters are about one token."""
    writes = sum(write for _product, write, _check in work)
    checks = sum(check for _product, _write, check in work)
    data = 100  # A generous size for the facts; a check also gets the text.
    parts = [
        cost(settings.AI_WRITE_MODEL, writes * (len(writer.prompt(version)) / 4 + data), writes * USUAL_OUTPUT),
        cost(settings.AI_CHECK_MODEL, checks * (len(writer.prompt(CHECK_PROMPT)) / 4 + 2 * data), checks * USUAL_OUTPUT),
    ]  # fmt: skip
    return {"writes": writes, "checks": checks, "cost": None if None in parts else sum(parts)}


class Pace:
    """Keeps requests to one model far enough apart."""

    def __init__(self):
        self.last = {}

    def before(self, model):
        def wait(_tries):
            due = self.last.get(model, -SECONDS_BETWEEN) + SECONDS_BETWEEN
            time.sleep(max(0, due - time.monotonic()))
            self.last[model] = time.monotonic()

        return wait


def run(version, products, saved, say=print):
    """Does what is left to do. Raises AiError if the service can't go on now."""
    pace = Pace()
    work = to_do(products, saved)
    for place, (product, needs_writing, _check) in enumerate(work, 1):
        say(f"{place}/{len(work)} {product['id']}")
        if needs_writing:
            saved["results"][product["id"]] = write_one(version, product, pace)
            save_json(results_path(version), saved)
        result = saved["results"][product["id"]]
        if result["text"] and result["model_check"] is None:
            result["model_check"] = check_one(facts_of(product), result["text"], pace)
            save_json(results_path(version), saved)


def write_one(version, product, pace):
    result = {
        "product": product, "status": "", "text": "", "input_tokens": 0, "output_tokens": 0,
        "requests": 0, "seconds": 0, "made_at": timezone.now().isoformat(timespec="seconds"),
        "checks": {}, "model_check": None, "human": None,
    }  # fmt: skip
    facts, language = facts_of(product), product["language"]
    try:
        result["status"], result["text"], reply = writer.write(
            facts, language, version,
            before_request=pace.before(settings.AI_WRITE_MODEL), patience=PATIENCE,
        )  # fmt: skip
    except ai.AiError as error:
        if error.kind != "bad_answer":
            raise  # Says nothing about the prompt, so it isn't a result.
        reply, result["status"] = getattr(error, "reply", None), "bad_answer"
        result |= {"requests": error.requests, "seconds": round(error.seconds, 2)}
    if reply:
        result |= numbers(reply)
    result["checks"] = {"status": result["status"] == product["expect"]}
    if result["text"]:
        result["checks"] |= writer.check(result["text"], facts, language)
    return result


def check_one(facts, text, pace):
    """{"unsupported_claims": [...]} or, if the model's answer is no use, {"error"}"""
    try:
        reply = ai.ask(
            settings.AI_CHECK_MODEL, writer.prompt(CHECK_PROMPT),
            {"facts": facts, "description": text}, "claims", VERDICT,
            before_request=pace.before(settings.AI_CHECK_MODEL), patience=PATIENCE,
        )  # fmt: skip
    except ai.AiError as error:
        if error.kind != "bad_answer":
            raise
        return {"error": "bad_answer"}
    claims = reply.data.get("unsupported_claims")
    if not isinstance(claims, list) or not all(
        isinstance(c, dict) and isinstance(c.get("quote"), str) and is_quote(c["quote"], text)
        for c in claims
    ):
        return {"error": "quote_not_in_text", **numbers(reply)}
    return {"unsupported_claims": claims, **numbers(reply)}


def is_quote(quote, text):
    quote = plain(quote).strip(" .,;:\"'")
    return bool(quote) and quote in plain(text)


def plain(text):
    return " ".join(text.replace("’", "'").replace("\u2011", "-").casefold().split())


def numbers(reply):
    return {
        "input_tokens": reply.input_tokens,
        "output_tokens": reply.output_tokens,
        "requests": reply.requests,
        "seconds": round(reply.seconds, 2),
    }


# --- Report ---------------------------------------------------------------


def model_says(result):
    """True if the model found every claim supported, None if it gave no usable answer."""
    check = result["model_check"]
    return None if not check or "error" in check else not check["unsupported_claims"]


def summary(saved, products):
    """The numbers for one prompt version. Rates are [passed, tried]."""
    current = {p["id"]: p for p in products}
    results = [r for key, r in saved["results"].items() if r["product"] == current.get(key)]
    setup = saved["setup"]

    def rate(values):
        values = [v for v in values if v is not None]
        return [sum(values), len(values)]

    checks = {name: rate(r["checks"].get(name) for r in results) for name in CODE_CHECKS}
    checks["model_check"] = rate(model_says(r) for r in results)

    both = [(r["human"] == "good", model_says(r)) for r in results if r["human"]]
    both = [(human, model) for human, model in both if model is not None]
    spent = [
        cost(setup["write_model"], sum(r["input_tokens"] for r in results), sum(r["output_tokens"] for r in results)),
        cost(
            setup["check_model"],
            sum((r["model_check"] or {}).get("input_tokens", 0) for r in results),
            sum((r["model_check"] or {}).get("output_tokens", 0) for r in results),
        ),
    ]  # fmt: skip
    return {
        "setup": setup,
        "products": len(results),
        "of": len(products),
        "checks": checks,
        "agreement": {
            "same": sum(human == model for human, model in both),
            "marked": len(both),
            "model_missed": sum(model and not human for human, model in both),
            "false_alarms": sum(human and not model for human, model in both),
        },
        "cost_usd": None if None in spent else round(sum(spent), 6),
        "seconds_per_text": round(sum(r["seconds"] for r in results) / len(results), 2) if results else None,
        "failed": [failure(r) for r in results if failure(r)["failed_checks"] or r["human"] == "bad"],
    }  # fmt: skip


def failure(result):
    failed = [name for name, passed in result["checks"].items() if not passed]
    check = result["model_check"] or {}
    if check.get("unsupported_claims"):
        failed.append("model_check")
    return {
        "product": result["product"],
        "status": result["status"],
        "text": result["text"],
        "failed_checks": failed,
        "unsupported_claims": check.get("unsupported_claims", []),
        "human": result["human"],
    }


def report(products):
    """Compares every prompt version with saved results. None if there are none."""
    files = sorted((FOLDER / "results").glob("*.json"))
    versions = [summary(json.loads(f.read_text(encoding="utf-8")), products) for f in files]
    versions = [v for v in versions if v["products"]]
    if not versions:
        return None
    return {"made_at": timezone.now().isoformat(timespec="seconds"), "versions": versions}


def as_markdown(data):
    versions = data["versions"]

    def row(title, values):
        return f"| {title} | " + " | ".join(values) + " |"

    def share(pair):
        passed, tried = pair
        return f"{passed / tried:.0%} ({passed}/{tried})" if tried else "–"

    def agreement(v):
        a = v["agreement"]
        if not a["marked"]:
            return "nothing marked yet"
        return (
            f"{share([a['same'], a['marked']])}, missed {a['model_missed']}, "
            f"false alarms {a['false_alarms']}"
        )

    lines = [
        "# AI descriptions: test results", "", f"Made on {data['made_at'][:10]}.", "",
        row("", [v["setup"]["prompt_version"] for v in versions]),
        "|---" * (len(versions) + 1) + "|",
        row("Products tested", [f"{v['products']} of {v['of']}" for v in versions]),
        row("Model", [v["setup"]["write_model"] for v in versions]),
    ]  # fmt: skip
    lines += [
        row(name.replace("_", " ").capitalize(), [share(v["checks"][name]) for v in versions])
        for name in [*CODE_CHECKS, "model_check"]
    ]
    lines += [
        row("Model check agrees with me", [agreement(v) for v in versions]),
        row("Cost at list price", ["unknown" if v["cost_usd"] is None else f"${v['cost_usd']:.4f}" for v in versions]),
        row("Average time", [f"{v['seconds_per_text']} s" for v in versions]),
    ]  # fmt: skip
    for v in versions:
        lines += ["", f"## Failed with {v['setup']['prompt_version']}: {len(v['failed'])}"]
        for f in v["failed"]:
            facts = json.dumps(facts_of(f["product"]), ensure_ascii=False)
            lines += ["", f"### {f['product']['id']}", "", f"Facts: `{facts}`", ""]
            lines += [f"Failed: {', '.join(f['failed_checks']) or 'nothing'}. Marked by hand: {f['human'] or 'not yet'}."]
            lines += ["", "> " + (f["text"] or f"No text ({f['status']}).")]
            lines += [f"- “{c['quote']}”: {c['reason']}" for c in f["unsupported_claims"]]
    return "\n".join(lines) + "\n"
