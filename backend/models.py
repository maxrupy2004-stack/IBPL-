from database import db
from datetime import datetime


class Subject(db.Model):
    __tablename__ = 'subjects'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    color = db.Column(db.String(20), default='#7c3aed')
    icon = db.Column(db.String(10), default='📚')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    tasks = db.relationship('Task', backref='subject', lazy=True, cascade='all, delete-orphan')
    schedule_blocks = db.relationship('ScheduleBlock', backref='subject', lazy=True, cascade='all, delete-orphan')
    pomodoro_sessions = db.relationship('PomodoroSession', backref='subject', lazy=True, cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'color': self.color,
            'icon': self.icon,
            'created_at': self.created_at.isoformat(),
            'task_count': len(self.tasks),
            'completed_count': sum(1 for t in self.tasks if t.status == 'completed')
        }


class Task(db.Model):
    __tablename__ = 'tasks'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    notes = db.Column(db.Text, default='')
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id'), nullable=True)
    due_date = db.Column(db.String(20), nullable=True)
    priority = db.Column(db.String(10), default='medium')  # low, medium, high
    status = db.Column(db.String(20), default='pending')   # pending, in_progress, completed
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'notes': self.notes,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else None,
            'subject_color': self.subject.color if self.subject else '#555',
            'due_date': self.due_date,
            'priority': self.priority,
            'status': self.status,
            'created_at': self.created_at.isoformat()
        }


class ScheduleBlock(db.Model):
    __tablename__ = 'schedule_blocks'
    id = db.Column(db.Integer, primary_key=True)
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id'), nullable=True)
    day_of_week = db.Column(db.Integer, nullable=False)  # 0=Mon ... 6=Sun
    start_hour = db.Column(db.Integer, nullable=False)   # 0-23
    end_hour = db.Column(db.Integer, nullable=False)
    label = db.Column(db.String(100), default='')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else self.label,
            'subject_color': self.subject.color if self.subject else '#7c3aed',
            'day_of_week': self.day_of_week,
            'start_hour': self.start_hour,
            'end_hour': self.end_hour,
            'label': self.label
        }


class PomodoroSession(db.Model):
    __tablename__ = 'pomodoro_sessions'
    id = db.Column(db.Integer, primary_key=True)
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id'), nullable=True)
    duration_minutes = db.Column(db.Integer, default=25)
    completed_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else 'General',
            'duration_minutes': self.duration_minutes,
            'completed_at': self.completed_at.isoformat()
        }
