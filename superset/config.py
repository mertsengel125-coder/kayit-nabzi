import os
SECRET_KEY = os.environ['SUPERSET_SECRET_KEY']
SQLALCHEMY_DATABASE_URI = 'sqlite:////app/superset_home/kayit.db'
SESSION_COOKIE_NAME = 'kn_superset'
WTF_CSRF_ENABLED = True
