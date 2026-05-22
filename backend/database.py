from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def init_db(app):
    db.init_app(app)
    with app.app_context():
        db.create_all()
        _seed_data()


def _seed_data():
    """Seed some initial subjects if DB is empty."""
    from models import Subject
    if Subject.query.count() == 0:
        seeds = [
            Subject(name='Mathematics', color='#7c3aed', icon='📐'),
            Subject(name='Physics', color='#06b6d4', icon='⚛️'),
            Subject(name='Computer Science', color='#10b981', icon='💻'),
            Subject(name='English', color='#f59e0b', icon='📖'),
        ]
        db.session.add_all(seeds)
        db.session.commit()
