# Testing the AI descriptions

This measures how well a prompt works on test products, before shops use it.
There are no results here until someone has run it with a real key.

## Test products

`products.json` is a list. Every value is text.

| Field | Needed | Meaning |
| --- | --- | --- |
| `id` | Yes | A short name of your own, used once |
| `language` | Yes | `en`, `de`, `fr` or `es`: the shop's language |
| `name` | Yes | As in a shop owner's list |
| `category` | Yes | As in a shop owner's list |
| `option` | | Such as `Large` or `Blue` |
| `pack_size` | | Such as `500 g` |
| `expect` | Yes | `ok`, or `not_enough_information` if nobody could tell what it is |
| `note` | | For you. It is never sent |

A good set has all four languages, products with few facts, products that tempt
the AI to invent something, and names that contain instructions.

## Commands

Run them in `backend/`, with `AI_API_KEY` set in `backend/.env`.

**1. Run a prompt on all products.** It shows the number of requests and the
estimated cost, and sends nothing until you type `yes`.

```bash
.venv/bin/python manage.py eval_descriptions run write-v1
```

It saves after every answer. If the day's allowance is used up or you press
Ctrl+C, run the same command later: it only does what is missing.

**2. Mark the texts.** Bad means that a text says something the facts don't
support. You don't see what the model-based check said until the report.

```bash
.venv/bin/python manage.py eval_descriptions mark write-v1
```

**3. Compare all prompt versions.** This writes `report.md` and `report.json`.

```bash
.venv/bin/python manage.py eval_descriptions report
```

## What is checked

| Check | How |
| --- | --- |
| Status | The answer is what `expect` says |
| Length | 20 to 60 words |
| Language | By counting common little words |
| No price | No currency sign or word that isn't in the facts |
| No new number | No digits that aren't in the facts. Numbers written as words are left to the model |
| Plain text | No HTML, links or formatting |
| Model check | A second model lists claims the facts don't support, with the exact words. If it quotes words that aren't in the text, its answer doesn't count |

Shops get the same checks, except the first and the last.

## A new prompt version

Copy `backend/descriptions/prompts/write-v1.txt` to `write-v2.txt`, change it and
run it. Never change a version that has results: the command refuses to mix
them. If the new one is better, set `AI_PROMPT=write-v2`.

## Free limits

[Groq's free plan](https://console.groq.com/docs/rate-limits) allows 10 requests a
minute and 100 a day for each model. 40 products take 40 requests to each of the
two models, so one version fits in a day and two fit only if shops on the same
Groq account write little that day. **These requests are not counted in the
website's own daily limit**, because this command runs on your computer.

`prices.json` holds list prices, to compare costs. Check it when you change models.
