import os
import sys

# Add backend directory to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from database import db, init_db
from models import Subject, Task, ScheduleBlock, PomodoroSession
from datetime import datetime, timedelta
from collections import defaultdict

# ── App Setup ──────────────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(BASE_DIR, 'frontend')

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path='')
app.config['SQLALCHEMY_DATABASE_URI'] = f"sqlite:///{os.path.join(BASE_DIR, 'study_planner.db')}"
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
CORS(app)
init_db(app)


# ── Serve Frontend ─────────────────────────────────────────────────────────────
@app.route('/')
def index():
    return send_from_directory(FRONTEND_DIR, 'index.html')


# ── Subjects ───────────────────────────────────────────────────────────────────
@app.route('/api/subjects', methods=['GET'])
def get_subjects():
    subjects = Subject.query.order_by(Subject.created_at.desc()).all()
    return jsonify([s.to_dict() for s in subjects])


@app.route('/api/subjects', methods=['POST'])
def create_subject():
    data = request.get_json()
    subject = Subject(
        name=data['name'],
        color=data.get('color', '#7c3aed'),
        icon=data.get('icon', '📚')
    )
    db.session.add(subject)
    db.session.commit()
    return jsonify(subject.to_dict()), 201


@app.route('/api/subjects/<int:sid>', methods=['PUT'])
def update_subject(sid):
    subject = Subject.query.get_or_404(sid)
    data = request.get_json()
    subject.name = data.get('name', subject.name)
    subject.color = data.get('color', subject.color)
    subject.icon = data.get('icon', subject.icon)
    db.session.commit()
    return jsonify(subject.to_dict())


@app.route('/api/subjects/<int:sid>', methods=['DELETE'])
def delete_subject(sid):
    subject = Subject.query.get_or_404(sid)
    db.session.delete(subject)
    db.session.commit()
    return jsonify({'message': 'Deleted'})


# ── Tasks ──────────────────────────────────────────────────────────────────────
@app.route('/api/tasks', methods=['GET'])
def get_tasks():
    q = Task.query
    if request.args.get('subject_id'):
        q = q.filter_by(subject_id=int(request.args['subject_id']))
    if request.args.get('status'):
        q = q.filter_by(status=request.args['status'])
    if request.args.get('priority'):
        q = q.filter_by(priority=request.args['priority'])
    tasks = q.order_by(Task.created_at.desc()).all()
    return jsonify([t.to_dict() for t in tasks])


@app.route('/api/tasks', methods=['POST'])
def create_task():
    data = request.get_json()
    task = Task(
        title=data['title'],
        notes=data.get('notes', ''),
        subject_id=data.get('subject_id'),
        due_date=data.get('due_date'),
        priority=data.get('priority', 'medium'),
        status=data.get('status', 'pending')
    )
    db.session.add(task)
    db.session.commit()
    return jsonify(task.to_dict()), 201


@app.route('/api/tasks/<int:tid>', methods=['PUT'])
def update_task(tid):
    task = Task.query.get_or_404(tid)
    data = request.get_json()
    task.title = data.get('title', task.title)
    task.notes = data.get('notes', task.notes)
    task.subject_id = data.get('subject_id', task.subject_id)
    task.due_date = data.get('due_date', task.due_date)
    task.priority = data.get('priority', task.priority)
    task.status = data.get('status', task.status)
    db.session.commit()
    return jsonify(task.to_dict())


@app.route('/api/tasks/<int:tid>', methods=['DELETE'])
def delete_task(tid):
    task = Task.query.get_or_404(tid)
    db.session.delete(task)
    db.session.commit()
    return jsonify({'message': 'Deleted'})


# ── Schedule ───────────────────────────────────────────────────────────────────
@app.route('/api/schedule', methods=['GET'])
def get_schedule():
    blocks = ScheduleBlock.query.order_by(ScheduleBlock.day_of_week, ScheduleBlock.start_hour).all()
    return jsonify([b.to_dict() for b in blocks])


@app.route('/api/schedule', methods=['POST'])
def create_schedule_block():
    data = request.get_json()
    block = ScheduleBlock(
        subject_id=data.get('subject_id'),
        day_of_week=data['day_of_week'],
        start_hour=data['start_hour'],
        end_hour=data['end_hour'],
        label=data.get('label', '')
    )
    db.session.add(block)
    db.session.commit()
    return jsonify(block.to_dict()), 201


@app.route('/api/schedule/<int:bid>', methods=['DELETE'])
def delete_schedule_block(bid):
    block = ScheduleBlock.query.get_or_404(bid)
    db.session.delete(block)
    db.session.commit()
    return jsonify({'message': 'Deleted'})


# ── Pomodoro Sessions ──────────────────────────────────────────────────────────
@app.route('/api/sessions', methods=['GET'])
def get_sessions():
    sessions = PomodoroSession.query.order_by(PomodoroSession.completed_at.desc()).limit(50).all()
    return jsonify([s.to_dict() for s in sessions])


@app.route('/api/sessions', methods=['POST'])
def log_session():
    data = request.get_json()
    session = PomodoroSession(
        subject_id=data.get('subject_id'),
        duration_minutes=data.get('duration_minutes', 25)
    )
    db.session.add(session)
    db.session.commit()
    return jsonify(session.to_dict()), 201


# ── Dashboard Stats ────────────────────────────────────────────────────────────
@app.route('/api/stats', methods=['GET'])
def get_stats():
    total_tasks = Task.query.count()
    completed_tasks = Task.query.filter_by(status='completed').count()
    pending_tasks = Task.query.filter_by(status='pending').count()

    today = datetime.utcnow().date()
    today_str = today.isoformat()
    due_today = Task.query.filter(Task.due_date == today_str, Task.status != 'completed').count()

    # Study hours last 7 days
    week_data = []
    for i in range(6, -1, -1):
        day = today - timedelta(days=i)
        day_start = datetime(day.year, day.month, day.day)
        day_end = day_start + timedelta(days=1)
        mins = db.session.query(db.func.sum(PomodoroSession.duration_minutes)).filter(
            PomodoroSession.completed_at >= day_start,
            PomodoroSession.completed_at < day_end
        ).scalar() or 0
        week_data.append({'date': day.strftime('%a'), 'minutes': mins})

    # Streak calculation
    streak = 0
    check_day = today
    while True:
        day_start = datetime(check_day.year, check_day.month, check_day.day)
        day_end = day_start + timedelta(days=1)
        count = PomodoroSession.query.filter(
            PomodoroSession.completed_at >= day_start,
            PomodoroSession.completed_at < day_end
        ).count()
        if count > 0:
            streak += 1
            check_day -= timedelta(days=1)
        else:
            break

    total_study_mins = db.session.query(db.func.sum(PomodoroSession.duration_minutes)).scalar() or 0

    return jsonify({
        'total_tasks': total_tasks,
        'completed_tasks': completed_tasks,
        'pending_tasks': pending_tasks,
        'due_today': due_today,
        'completion_rate': round((completed_tasks / total_tasks * 100) if total_tasks else 0, 1),
        'streak_days': streak,
        'total_study_hours': round(total_study_mins / 60, 1),
        'week_study_data': week_data
    })


# ── Entry Point ────────────────────────────────────────────────────────────────
if __name__ == '__main__':
    print("Student Study Planner running at http://localhost:5000")
    app.run(debug=True, port=5000)

