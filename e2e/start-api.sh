# Starts the API with a fresh database and the demo shop. Runs in backend/.
set -e
python=.venv/bin/python
[ -x "$python" ] || python=python
rm -f e2e.sqlite3
"$python" manage.py migrate --verbosity 0
"$python" manage.py seed_store
exec "$python" manage.py runserver 8100 --noreload
