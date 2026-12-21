FROM apache/superset:4.1.4
USER root
RUN pip install --no-cache-dir --no-deps psycopg2-binary==2.9.10
COPY . /app/superset/static/assets/
USER superset
