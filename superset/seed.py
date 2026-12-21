"""Install one read-only virtual dataset and a saved chart, idempotently."""
import json
import os
from superset.app import create_app

app = create_app()
with app.app_context():
    from superset import db, security_manager as sm
    from superset.models.core import Database
    from superset.models.slice import Slice
    from superset.connectors.sqla.models import SqlaTable, TableColumn
    session = db.session
    admin = sm.find_user(username='admin') or sm.add_user(
        'admin', 'Arif Mert', 'Şengel', 'admin@localhost.local',
        sm.find_role('Admin'), os.environ['SS_PASSWORD'])
    conn = session.query(Database).filter_by(database_name='Kayıt SQL').first()
    if not conn:
        conn = Database(database_name='Kayıt SQL', expose_in_sqllab=False)
        conn.set_sqlalchemy_uri('postgresql+psycopg2://observer:'+os.environ['READER_PASSWORD']+'@db:5432/kayit')
        session.add(conn)
        session.commit()
    dataset = session.query(SqlaTable).filter_by(table_name='kayit_ozet',database_id=conn.id).first()
    if not dataset:
        dataset = SqlaTable(table_name='kayit_ozet',database=conn,schema='public',owners=[admin])
        dataset.columns = [TableColumn(column_name=k,type=t,groupby=True,filterable=True)
            for k,t in [('operation','VARCHAR'),('p95','FLOAT'),('median_ms','FLOAT'),('requests','INTEGER'),('error_rate','FLOAT')]]
        session.add(dataset)
    dataset.sql = """SELECT operation,
       percentile_disc(0.95) WITHIN GROUP (ORDER BY duration_ms) AS p95,
       percentile_cont(0.50) WITHIN GROUP (ORDER BY duration_ms) AS median_ms,
       count(*) AS requests, 100.0*count(*) FILTER(WHERE status>=400)/count(*) AS error_rate
       FROM samples WHERE ts >= now()-interval '3 minutes' AND ts < now() GROUP BY operation"""
    session.commit()
    key = 'ext-kayit-nabzi'
    chart = session.query(Slice).filter_by(viz_type=key,datasource_id=dataset.id).first()
    if not chart:
        chart = Slice(slice_name='Kayıt Nabzı · Arif Mert Şengel',viz_type=key,datasource_type='table',datasource_id=dataset.id,owners=[admin])
        chart.params=json.dumps(dict(datasource=f'{dataset.id}__table',viz_type=key,show_median=True,adhoc_filters=[]))
        session.add(chart)
        session.commit()
    print('Explore /explore/?slice_id='+str(chart.id),flush=True)
