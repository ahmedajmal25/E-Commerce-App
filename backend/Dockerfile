FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# The key is only needed to start Django; this one signs nothing.
RUN SECRET_KEY=build-only python manage.py collectstatic --noinput \
  && useradd --system --create-home app && mkdir -p media && chown app media
USER app
EXPOSE 8000
# Access logs would contain visitors' addresses; errors are logged by Django.
CMD ["gunicorn", "config.wsgi", "--bind", "0.0.0.0:8000", "--workers", "3", "--timeout", "120"]
