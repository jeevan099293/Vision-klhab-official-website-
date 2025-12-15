from flask import Flask, render_template, request, jsonify, send_from_directory, session, redirect, url_for
from flask_cors import CORS
from flask_socketio import SocketIO, emit, join_room, leave_room
from pymongo import MongoClient
from bson import ObjectId
from datetime import datetime
import os
from werkzeug.utils import secure_filename
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
from openai import OpenAI

app = Flask(__name__, static_folder='static', template_folder='templates')
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'your-secret-key-here-change-in-production')
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 100 * 1024 * 1024  # 100MB max file size

CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*")

# OpenAI configuration for chatbots
OPENAI_API_KEY = os.getenv('OPENAI_API_KEY')
openai_client = OpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY else None

# Google OAuth configuration
GOOGLE_CLIENT_ID = os.getenv('GOOGLE_CLIENT_ID')

# MongoDB connection (use MONGO_URI when provided, fallback to local dev)
MONGO_URI = os.environ.get('MONGO_URI', 'mongodb://localhost:27017/vision_klab')
client = MongoClient(MONGO_URI)
db = client.get_default_database() if '/' in MONGO_URI.rsplit('/', 1)[-1] else client['vision_klab']
notes_collection = db['notes']
videos_collection = db['videos']
chat_collection = db['chat']
users_collection = db['users']
favorites_collection = db['favorites']
comments_collection = db['comments']
announcements_collection = db['announcements']
doubts_collection = db['doubts']
assignments_collection = db['assignments']

# Create upload folders if they don't exist
os.makedirs('uploads/notes', exist_ok=True)
os.makedirs('uploads/videos', exist_ok=True)
os.makedirs('uploads/doubts', exist_ok=True)
os.makedirs('uploads/assignments', exist_ok=True)


def ensure_default_admin():
    """Ensure there is at least one admin user.

    Creates a default admin if none exists, using environment variables
    ADMIN_USERNAME / ADMIN_EMAIL / ADMIN_PASSWORD when provided, or
    falling back to admin/admin@visionklab.com/admin123 for local use.
    """
    existing_admin = users_collection.find_one({'is_admin': True})
    if existing_admin:
        return

    username = os.getenv('ADMIN_USERNAME', 'admin')
    email = os.getenv('ADMIN_EMAIL', 'admin@visionklab.com')
    password = os.getenv('ADMIN_PASSWORD', 'admin123')

    existing = users_collection.find_one({'$or': [{'username': username}, {'email': email}]})
    if existing:
        users_collection.update_one(
            {'_id': existing['_id']},
            {'$set': {'is_admin': True, 'role': existing.get('role', 'admin')}}
        )
        print(f"[VisionKlab] Existing user '{username}' marked as admin.")
        return

    admin_user = {
        'username': username,
        'email': email,
        'password': generate_password_hash(password),
        'is_admin': True,
        'is_founder': False,
        'role': 'admin',
        'created_at': datetime.now(),
        'profile_picture': None,
    }
    result = users_collection.insert_one(admin_user)
    print("[VisionKlab] Default admin user created.")
    print(f"  Username: {username}")
    print(f"  Email   : {email}")
    print(f"  Password: {password}")
    print(f"  User ID : {result.inserted_id}")


ensure_default_admin()

# Login required decorator
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated_function

# Admin required decorator
def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return redirect(url_for('login'))
        user = users_collection.find_one({'_id': ObjectId(session['user_id'])})
        if not user or not user.get('is_admin'):
            # For API requests, keep JSON error; for pages, redirect
            if request.accept_mimetypes.best == 'application/json' or request.path.startswith('/api/'):
                return jsonify({'error': 'Admin access required'}), 403
            return redirect(url_for('index'))
        return f(*args, **kwargs)
    return decorated_function


def staff_required(f):
    """Require Admin or Founder for protected API routes."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return redirect(url_for('login'))
        user = users_collection.find_one({'_id': ObjectId(session['user_id'])})
        if not user or not (user.get('is_admin') or user.get('is_founder')):
            return jsonify({'error': 'Staff access required'}), 403
        return f(*args, **kwargs)
    return decorated_function

# Authentication Routes
@app.route('/login')
def login():
    return render_template('login.html', google_client_id=GOOGLE_CLIENT_ID)

@app.route('/register')
def register():
    return render_template('register.html')

@app.route('/api/register', methods=['POST'])
def api_register():
    data = request.get_json()
    username = data.get('username')
    email = data.get('email')
    password = data.get('password')
    
    if users_collection.find_one({'$or': [{'username': username}, {'email': email}]}):
        return jsonify({'error': 'Username or email already exists'}), 400
    
    user = {
        'username': username,
        'email': email,
        'password': generate_password_hash(password),
        'is_admin': False,
        'is_founder': False,
        'role': 'student',
        'created_at': datetime.now(),
        'profile_picture': None
    }
    
    result = users_collection.insert_one(user)
    session['user_id'] = str(result.inserted_id)
    session['username'] = username
    
    return jsonify({'message': 'Registration successful', 'user_id': str(result.inserted_id)})

@app.route('/api/login', methods=['POST'])
def api_login():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    
    user = users_collection.find_one({'username': username})
    
    if user and check_password_hash(user['password'], password):
        session['user_id'] = str(user['_id'])
        session['username'] = user['username']
        session['is_admin'] = user.get('is_admin', False)
        session['is_founder'] = user.get('is_founder', False)
        session['role'] = user.get('role', 'admin' if user.get('is_admin') else 'student')
        return jsonify({
            'message': 'Login successful',
            'user_id': str(user['_id']),
            'username': user['username'],
            'is_admin': user.get('is_admin', False),
            'is_founder': user.get('is_founder', False),
            'role': user.get('role', 'admin' if user.get('is_admin') else 'student')
        })
    
    return jsonify({'error': 'Invalid credentials'}), 401

@app.route('/api/logout', methods=['POST'])
def api_logout():
    session.clear()
    return jsonify({'message': 'Logged out successfully'})

# Google OAuth Routes
@app.route('/api/auth/google', methods=['POST'])
def google_auth():
    data = request.get_json()
    google_token = data.get('credential')
    
    try:
        # Verify Google token (in production, verify with Google API)
        # For now, we'll accept the token and extract user info
        import json
        import base64
        
        # Decode JWT token (simplified - in production use proper JWT library)
        parts = google_token.split('.')
        if len(parts) == 3:
            payload = parts[1]
            # Add padding if needed
            padding = 4 - len(payload) % 4
            if padding != 4:
                payload += '=' * padding
            
            decoded = base64.urlsafe_b64decode(payload)
            user_info = json.loads(decoded)
            
            email = user_info.get('email')
            name = user_info.get('name', email.split('@')[0])
            
            # Check if user exists
            user = users_collection.find_one({'email': email})
            
            if not user:
                # Create new user
                user = {
                    'username': name,
                    'email': email,
                    'password': None,  # OAuth users don't have password
                    'is_admin': False,
                    'is_founder': False,
                    'role': 'student',
                    'created_at': datetime.now(),
                    'profile_picture': user_info.get('picture'),
                    'oauth_provider': 'google'
                }
                result = users_collection.insert_one(user)
                user['_id'] = result.inserted_id
            
            # Create session
            session['user_id'] = str(user['_id'])
            session['username'] = user['username']
            session['is_admin'] = user.get('is_admin', False)
            session['is_founder'] = user.get('is_founder', False)
            session['role'] = user.get('role', 'admin' if user.get('is_admin') else 'student')
            
            return jsonify({
                'message': 'Login successful',
                'user_id': str(user['_id']),
                'username': user['username'],
                'is_admin': user.get('is_admin', False),
                'is_founder': user.get('is_founder', False),
                'role': user.get('role', 'admin' if user.get('is_admin') else 'student')
            })
    except Exception as e:
        print(f"Google auth error: {e}")
        return jsonify({'error': 'Google authentication failed'}), 401
    
    return jsonify({'error': 'Invalid token'}), 401

@app.route('/api/current-user')
def current_user():
    """Return the currently logged-in user.

    Response shape keeps backward compatibility:
    - When logged in: returns both a nested `user` object and flat fields.
    - When not logged in: {"user": None}.
    """
    if 'user_id' in session:
        user = users_collection.find_one({'_id': ObjectId(session['user_id'])})
        if not user:
            return jsonify({'user': None})

        user_payload = {
            'id': str(user['_id']),
            'username': user['username'],
            'email': user['email'],
            'is_admin': user.get('is_admin', False),
            'is_founder': user.get('is_founder', False),
            'role': user.get('role', 'admin' if user.get('is_admin') else 'student'),
        }
        # Include both nested and flat fields so existing JS continues to work
        return jsonify({
            'user': user_payload,
            'user_id': user_payload['id'],
            'username': user_payload['username'],
            'email': user_payload['email'],
            'is_admin': user_payload['is_admin'],
            'is_founder': user_payload['is_founder'],
            'role': user_payload['role'],
        })

    return jsonify({'user': None})

# Main Routes
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/notes')
def notes():
    return render_template('notes.html')

@app.route('/videos')
def videos():
    return render_template('videos.html')

@app.route('/chat')
def chat():
    return render_template('chat.html')

@app.route('/doubts')
@login_required
def doubts_page():
    return render_template('doubts.html')

@app.route('/announcements')
def announcements_page():
    return render_template('announcements.html')

@app.route('/syllabus')
def syllabus_page():
    return render_template('syllabus.html')

@app.route('/questions')
def questions_page():
    return render_template('questions.html')

@app.route('/resources')
def resources_page():
    return render_template('resources.html')

@app.route('/classes')
def classes_page():
    return render_template('classes.html')

@app.route('/assignments')
def assignments_page():
    return render_template('assignments.html')

@app.route('/about')
def about_page():
    return render_template('about.html')

@app.route('/contact')
def contact_page():
    return render_template('contact.html')

@app.route('/profile')
@login_required
def profile():
    return render_template('profile.html')

@app.route('/admin')
@admin_required
def admin():
    return render_template('admin.html')

# API Routes for Notes
@app.route('/api/notes', methods=['GET'])
def get_notes():
    notes = list(notes_collection.find().sort('upload_date', -1))
    for note in notes:
        note['_id'] = str(note['_id'])
        # Get rating stats
        comments = list(comments_collection.find({'content_id': note['_id'], 'content_type': 'note'}))
        if comments:
            avg_rating = sum(c.get('rating', 0) for c in comments) / len(comments)
            note['rating'] = round(avg_rating, 1)
            note['rating_count'] = len(comments)
        else:
            note['rating'] = 0
            note['rating_count'] = 0
    return jsonify(notes)

@app.route('/api/notes', methods=['POST'])
@admin_required
def upload_note():
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['file']
    title = request.form.get('title')
    description = request.form.get('description')
    category = request.form.get('category')
    
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    filename = secure_filename(file.filename)
    filepath = os.path.join('uploads/notes', filename)
    file.save(filepath)
    
    note = {
        'title': title,
        'description': description,
        'category': category,
        'filename': filename,
        'filepath': filepath,
        'upload_date': datetime.now(),
        'uploaded_by': session.get('user_id', 'Anonymous'),
        'uploader_name': session.get('username', 'Anonymous')
    }
    
    result = notes_collection.insert_one(note)
    note['_id'] = str(result.inserted_id)

    # Notify all connected clients that new study material is available
    socketio.emit('content_uploaded', {
        'type': 'note',
        'title': title,
        'category': category,
        'uploaded_by': session.get('username', 'Admin')
    }, broadcast=True)

    return jsonify(note), 201

@app.route('/api/notes/<note_id>', methods=['DELETE'])
def delete_note(note_id):
    note = notes_collection.find_one({'_id': ObjectId(note_id)})
    if not note:
        return jsonify({'error': 'Note not found'}), 404
    
    # Check if user is admin or owner
    if session.get('is_admin') or note.get('uploaded_by') == session.get('user_id'):
        notes_collection.delete_one({'_id': ObjectId(note_id)})
        return jsonify({'message': 'Note deleted successfully'})
    
    return jsonify({'error': 'Unauthorized'}), 403

# API Routes for Videos
@app.route('/api/videos', methods=['GET'])
def get_videos():
    videos = list(videos_collection.find().sort('upload_date', -1))
    for video in videos:
        video['_id'] = str(video['_id'])
        # Get rating stats
        comments = list(comments_collection.find({'content_id': video['_id'], 'content_type': 'video'}))
        if comments:
            avg_rating = sum(c.get('rating', 0) for c in comments) / len(comments)
            video['rating'] = round(avg_rating, 1)
            video['rating_count'] = len(comments)
        else:
            video['rating'] = 0
            video['rating_count'] = 0
    return jsonify(videos)

@app.route('/api/videos', methods=['POST'])
@admin_required
def upload_video():
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['file']
    title = request.form.get('title')
    description = request.form.get('description')
    subject = request.form.get('subject')
    
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    filename = secure_filename(file.filename)
    filepath = os.path.join('uploads/videos', filename)
    file.save(filepath)
    
    video = {
        'title': title,
        'description': description,
        'subject': subject,
        'filename': filename,
        'filepath': filepath,
        'upload_date': datetime.now(),
        'uploaded_by': session.get('user_id', 'Anonymous'),
        'uploader_name': session.get('username', 'Anonymous')
    }
    
    result = videos_collection.insert_one(video)
    video['_id'] = str(result.inserted_id)

    # Notify all connected clients that a new recorded class is available
    socketio.emit('content_uploaded', {
        'type': 'video',
        'title': title,
        'subject': subject,
        'uploaded_by': session.get('username', 'Admin')
    }, broadcast=True)

    return jsonify(video), 201

@app.route('/api/videos/<video_id>', methods=['DELETE'])
def delete_video(video_id):
    video = videos_collection.find_one({'_id': ObjectId(video_id)})
    if not video:
        return jsonify({'error': 'Video not found'}), 404
    
    # Check if user is admin or owner
    if session.get('is_admin') or video.get('uploaded_by') == session.get('user_id'):
        videos_collection.delete_one({'_id': ObjectId(video_id)})
        return jsonify({'message': 'Video deleted successfully'})
    
    return jsonify({'error': 'Unauthorized'}), 403


# Assignments Routes
@app.route('/api/assignments', methods=['GET'])
def get_assignments():
    assignments = list(assignments_collection.find().sort('created_at', -1))
    output = []
    for a in assignments:
        item = {
            '_id': str(a['_id']),
            'title': a.get('title', ''),
            'description': a.get('description', ''),
            'subject': a.get('subject', ''),
            'due_date': a.get('due_date').isoformat() if a.get('due_date') else None,
            'created_at': a.get('created_at').isoformat() if a.get('created_at') else None,
            'filename': a.get('filename'),
            'uploader_name': a.get('uploader_name', 'Admin')
        }
        output.append(item)
    return jsonify(output)


@app.route('/api/assignments', methods=['POST'])
@admin_required
def create_assignment():
    title = request.form.get('title', '').strip()
    description = request.form.get('description', '').strip()
    subject = request.form.get('subject', '').strip()
    due_date_raw = request.form.get('due_date', '').strip()

    if not title or not description:
        return jsonify({'error': 'Title and description are required'}), 400

    due_date = None
    if due_date_raw:
        try:
            # Expect YYYY-MM-DD from date input
            due_date = datetime.strptime(due_date_raw, '%Y-%m-%d')
        except ValueError:
            pass

    file = request.files.get('file')
    filename = None
    if file and file.filename:
        safe_name = secure_filename(file.filename)
        save_path = os.path.join('uploads/assignments', safe_name)
        file.save(save_path)
        filename = safe_name

    assignment = {
        'title': title,
        'description': description,
        'subject': subject,
        'due_date': due_date,
        'filename': filename,
        'created_at': datetime.now(),
        'uploaded_by': session.get('user_id', 'Admin'),
        'uploader_name': session.get('username', 'Admin'),
    }

    result = assignments_collection.insert_one(assignment)
    assignment['_id'] = str(result.inserted_id)

    # Notify clients that a new assignment is available
    socketio.emit('content_uploaded', {
        'type': 'assignment',
        'title': title,
        'subject': subject,
        'uploaded_by': assignment['uploader_name']
    }, broadcast=True)

    return jsonify(assignment), 201


@app.route('/api/assignments/<assignment_id>', methods=['DELETE'])
@admin_required
def delete_assignment(assignment_id):
    assignment = assignments_collection.find_one({'_id': ObjectId(assignment_id)})
    if not assignment:
        return jsonify({'error': 'Assignment not found'}), 404

    assignments_collection.delete_one({'_id': ObjectId(assignment_id)})
    return jsonify({'message': 'Assignment deleted successfully'})

# Favorites Routes
@app.route('/api/favorites', methods=['GET'])
def get_favorites():
    if 'user_id' not in session:
        return jsonify([])
    favorites = list(favorites_collection.find({'user_id': session['user_id']}))
    for fav in favorites:
        fav['_id'] = str(fav['_id'])
    return jsonify(favorites)

@app.route('/api/favorites', methods=['POST'])
def add_favorite():
    if 'user_id' not in session:
        return jsonify({'error': 'Login required'}), 401
    data = request.get_json()
    favorite = {
        'user_id': session['user_id'],
        'content_id': data['content_id'],
        'content_type': data['content_type'],
        'created_at': datetime.now()
    }
    result = favorites_collection.insert_one(favorite)
    favorite['_id'] = str(result.inserted_id)
    return jsonify(favorite), 201

@app.route('/api/favorites/<content_id>', methods=['DELETE'])
def remove_favorite(content_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Login required'}), 401
    favorites_collection.delete_one({
        'user_id': session['user_id'],
        'content_id': content_id
    })
    return jsonify({'message': 'Removed from favorites'})

# Comments and Ratings Routes
@app.route('/api/comments/<content_type>/<content_id>', methods=['GET'])
def get_comments(content_type, content_id):
    comments = list(comments_collection.find({
        'content_type': content_type,
        'content_id': content_id
    }).sort('created_at', -1))
    for comment in comments:
        comment['_id'] = str(comment['_id'])
        comment['created_at'] = comment['created_at'].isoformat()
    return jsonify(comments)

@app.route('/api/comments', methods=['POST'])
def add_comment():
    if 'user_id' not in session:
        return jsonify({'error': 'Login required'}), 401
    data = request.get_json()
    comment = {
        'content_type': data['content_type'],
        'content_id': data['content_id'],
        'user_id': session['user_id'],
        'username': session['username'],
        'comment': data['comment'],
        'rating': data.get('rating', 0),
        'created_at': datetime.now()
    }
    result = comments_collection.insert_one(comment)
    comment['_id'] = str(result.inserted_id)
    comment['created_at'] = comment['created_at'].isoformat()
    return jsonify(comment), 201

# Announcements Routes
@app.route('/api/announcements', methods=['GET'])
def get_announcements():
    announcements = list(announcements_collection.find({'active': True}).sort('created_at', -1).limit(5))
    for announcement in announcements:
        announcement['_id'] = str(announcement['_id'])
        announcement['created_at'] = announcement['created_at'].isoformat()
    return jsonify(announcements)

@app.route('/api/announcements', methods=['POST'])
def create_announcement():
    if not session.get('is_admin'):
        return jsonify({'error': 'Admin access required'}), 403
    data = request.get_json()
    announcement = {
        'title': data['title'],
        'message': data['message'],
        'type': data.get('type', 'info'),
        'active': True,
        'created_at': datetime.now(),
        'created_by': session['username']
    }
    result = announcements_collection.insert_one(announcement)
    announcement['_id'] = str(result.inserted_id)
    announcement['created_at'] = announcement['created_at'].isoformat()
    return jsonify(announcement), 201

@app.route('/api/announcements/<announcement_id>', methods=['DELETE'])
def delete_announcement(announcement_id):
    if not session.get('is_admin'):
        return jsonify({'error': 'Admin access required'}), 403
    announcements_collection.update_one(
        {'_id': ObjectId(announcement_id)},
        {'$set': {'active': False}}
    )
    return jsonify({'message': 'Announcement deleted'})

# Admin Stats
@app.route('/api/admin/stats')
def admin_stats():
    if not session.get('is_admin'):
        return jsonify({'error': 'Admin access required'}), 403
    stats = {
        'users': users_collection.count_documents({}),
        'notes': notes_collection.count_documents({}),
        'videos': videos_collection.count_documents({}),
        'comments': comments_collection.count_documents({}),
        'recent_users': list(users_collection.find().sort('created_at', -1).limit(5)),
        'recent_notes': list(notes_collection.find().sort('upload_date', -1).limit(5)),
        'recent_videos': list(videos_collection.find().sort('upload_date', -1).limit(5))
    }
    
    # Convert ObjectIds to strings
    for user in stats['recent_users']:
        user['_id'] = str(user['_id'])
        user.pop('password', None)
    for note in stats['recent_notes']:
        note['_id'] = str(note['_id'])
    for video in stats['recent_videos']:
        video['_id'] = str(video['_id'])
    
    return jsonify(stats)


def serialize_doubt(doc):
    """Convert a doubt document to a JSON-serializable dict."""
    if not doc:
        return None

    replies = []
    for r in doc.get('replies', []):
        replies.append({
            'sender_id': r.get('sender_id'),
            'sender_name': r.get('sender_name'),
            'sender_role': r.get('sender_role'),
            'message': r.get('message'),
            'created_at': r.get('created_at').isoformat() if r.get('created_at') else None
        })

    return {
        '_id': str(doc['_id']),
        'student_id': doc.get('student_id'),
        'student_name': doc.get('student_name'),
        'subject': doc.get('subject', ''),
        'category': doc.get('category', ''),
        'recipient': doc.get('recipient', 'admin'),
        'message': doc.get('message', ''),
        'status': doc.get('status', 'Pending'),
        'attachment_filename': doc.get('attachment_filename'),
        'attachment_url': url_for('download_doubt_attachment', filename=doc['attachment_filename']) if doc.get('attachment_filename') else None,
        'created_at': doc.get('created_at').isoformat() if doc.get('created_at') else None,
        'updated_at': doc.get('updated_at').isoformat() if doc.get('updated_at') else None,
        'replies': replies
    }


# Doubts API
@app.route('/api/doubts', methods=['POST'])
def create_doubt():
    if 'user_id' not in session:
        return jsonify({'error': 'Login required'}), 401

    subject = request.form.get('subject', '').strip()
    category = request.form.get('category', '').strip()
    recipient = request.form.get('recipient', 'admin').strip().lower()
    message = request.form.get('message', '').strip()

    if not message:
        return jsonify({'error': 'Doubt message is required'}), 400

    if recipient not in ('admin', 'founder', 'both'):
        recipient = 'admin'

    attachment = request.files.get('attachment')
    attachment_filename = None
    if attachment and attachment.filename:
        safe_name = secure_filename(attachment.filename)
        save_path = os.path.join('uploads/doubts', safe_name)
        attachment.save(save_path)
        attachment_filename = safe_name

    doubt = {
        'student_id': session['user_id'],
        'student_name': session.get('username', 'Student'),
        'subject': subject,
        'category': category,
        'recipient': recipient,
        'message': message,
        'attachment_filename': attachment_filename,
        'status': 'Pending',
        'created_at': datetime.now(),
        'updated_at': datetime.now(),
        'replies': []
    }

    result = doubts_collection.insert_one(doubt)
    doubt['_id'] = result.inserted_id
    payload = serialize_doubt(doubt)

    # Real-time notification to staff based on recipient
    if recipient in ('admin', 'both'):
        socketio.emit('new_doubt', payload, room='admins')
    if recipient in ('founder', 'both'):
        socketio.emit('new_doubt', payload, room='founders')

    return jsonify(payload), 201


@app.route('/api/doubts/my')
def get_my_doubts():
    if 'user_id' not in session:
        return jsonify({'error': 'Login required'}), 401

    doubts = list(doubts_collection.find({'student_id': session['user_id']}).sort('created_at', -1))
    return jsonify([serialize_doubt(d) for d in doubts])


@app.route('/api/doubts', methods=['GET'])
def get_all_doubts():
    # Only staff can see all doubts
    if not (session.get('is_admin') or session.get('is_founder')):
        return jsonify({'error': 'Staff access required'}), 403

    status = request.args.get('status')
    query = {}
    if status and status.lower() != 'all':
        query['status'] = status

    # Filter by intended recipient for non-founder/admin-only roles
    recipient_filter = None
    is_admin = session.get('is_admin')
    is_founder = session.get('is_founder')

    if is_admin and not is_founder:
        recipient_filter = 'admin'
    elif is_founder and not is_admin:
        recipient_filter = 'founder'

    if recipient_filter:
        query['$or'] = [
            {'recipient': recipient_filter},
            {'recipient': 'both'}
        ]

    doubts = list(doubts_collection.find(query).sort('created_at', -1))
    return jsonify([serialize_doubt(d) for d in doubts])


@app.route('/api/doubts/<doubt_id>/status', methods=['POST'])
def update_doubt_status(doubt_id):
    if not (session.get('is_admin') or session.get('is_founder')):
        return jsonify({'error': 'Staff access required'}), 403

    data = request.get_json() or {}
    status = data.get('status')
    valid_statuses = ['Pending', 'In Progress', 'Resolved']
    if status not in valid_statuses:
        return jsonify({'error': 'Invalid status'}), 400

    doubts_collection.update_one(
        {'_id': ObjectId(doubt_id)},
        {'$set': {'status': status, 'updated_at': datetime.now()}}
    )
    doubt = doubts_collection.find_one({'_id': ObjectId(doubt_id)})
    if not doubt:
        return jsonify({'error': 'Doubt not found'}), 404

    payload = serialize_doubt(doubt)

    # Notify staff and the student about status change
    socketio.emit('doubt_updated', payload, room='admins')
    socketio.emit('doubt_updated', payload, room='founders')
    if doubt.get('student_id'):
        socketio.emit('doubt_updated', payload, room=f"user_{doubt['student_id']}")

    return jsonify(payload)


@app.route('/api/doubts/<doubt_id>/reply', methods=['POST'])
def reply_to_doubt(doubt_id):
    if not (session.get('is_admin') or session.get('is_founder')):
        return jsonify({'error': 'Staff access required'}), 403

    data = request.get_json() or {}
    message = data.get('message', '').strip()
    if not message:
        return jsonify({'error': 'Reply message is required'}), 400

    sender_role = 'Founder' if session.get('is_founder') else 'Admin'

    reply = {
        'sender_id': session.get('user_id'),
        'sender_name': session.get('username', sender_role),
        'sender_role': sender_role,
        'message': message,
        'created_at': datetime.now()
    }

    doubts_collection.update_one(
        {'_id': ObjectId(doubt_id)},
        {
            '$push': {'replies': reply},
            '$set': {'updated_at': datetime.now()}
        }
    )
    doubt = doubts_collection.find_one({'_id': ObjectId(doubt_id)})
    if not doubt:
        return jsonify({'error': 'Doubt not found'}), 404

    payload = serialize_doubt(doubt)

    # Notify student and staff in real-time
    if doubt.get('student_id'):
        socketio.emit('doubt_reply', payload, room=f"user_{doubt['student_id']}")
    socketio.emit('doubt_updated', payload, room='admins')
    socketio.emit('doubt_updated', payload, room='founders')

    # Optional: here you could trigger an email notification to the student

    return jsonify(payload)

# Download routes
@app.route('/downloads/notes/<filename>')
def download_note(filename):
    return send_from_directory('uploads/notes', filename, as_attachment=True)

@app.route('/downloads/videos/<filename>')
def download_video(filename):
    return send_from_directory('uploads/videos', filename, as_attachment=True)


@app.route('/downloads/doubts/<filename>')
@login_required
def download_doubt_attachment(filename):
    return send_from_directory('uploads/doubts', filename, as_attachment=True)


@app.route('/downloads/assignments/<filename>')
@login_required
def download_assignment_file(filename):
    return send_from_directory('uploads/assignments', filename, as_attachment=True)

# WebSocket events for chat
@socketio.on('connect')
def handle_connect():
    print('Client connected')
    emit('connected', {'message': 'Connected to chat server'})

@socketio.on('disconnect')
def handle_disconnect():
    print('Client disconnected')

@socketio.on('join')
def handle_join(data):
    username = data['username']
    room = data.get('room', 'general')
    join_room(room)
    emit('message', {
        'username': 'System',
        'message': f'{username} has joined the room',
        'timestamp': datetime.now().isoformat()
    }, room=room)

@socketio.on('leave')
def handle_leave(data):
    username = data['username']
    room = data.get('room', 'general')
    leave_room(room)
    emit('message', {
        'username': 'System',
        'message': f'{username} has left the room',
        'timestamp': datetime.now().isoformat()
    }, room=room)

@socketio.on('join_admin')
def handle_join_admin(data):
    # Only allow real admins (logged-in) to receive doubt notifications
    if not session.get('is_admin'):
        return
    username = data.get('username', 'Admin')
    join_room('admins')
    print(f'Admin {username} joined admins notification room')


@socketio.on('join_founder')
def handle_join_founder(data):
    if not session.get('is_founder'):
        return
    username = data.get('username', 'Founder')
    join_room('founders')
    print(f'Founder {username} joined founders notification room')

@socketio.on('send_message')
def handle_message(data):
    room = data.get('room', 'general')
    message_data = {
        'username': data['username'],
        'message': data['message'],
        'timestamp': datetime.now().isoformat()
    }
    
    # Save to database
    chat_collection.insert_one({
        'room': room,
        'username': data['username'],
        'message': data['message'],
        'timestamp': datetime.now()
    })
    
    emit('message', message_data, room=room)

    # If a doubt is asked in the help room, notify all admins immediately
    if room == 'help':
        emit('doubt_notification', message_data, room='admins')


@socketio.on('join_user')
def handle_join_user(data):
    if 'user_id' not in session:
        return
    user_room = f"user_{session['user_id']}"
    join_room(user_room)
    username = session.get('username', 'Student')
    print(f"User {username} joined personal room {user_room}")

@app.route('/api/chat/history/<room>')
def get_chat_history(room):
    messages = list(chat_collection.find({'room': room}).sort('timestamp', -1).limit(50))
    for msg in messages:
        msg['_id'] = str(msg['_id'])
        msg['timestamp'] = msg['timestamp'].isoformat()
    return jsonify(messages[::-1])  # Reverse to show oldest first


def _offline_chat_response(bot: str, user_message: str) -> str:
    """Fallback responses when OpenAI is not configured.

    This keeps the chatbot usable for students even without an API key.
    """
    text = user_message.lower()

    if bot == "vision":
        if any(k in text for k in ["notes", "pdf", "material"]):
            return (
                "Right now I am in offline mode, but you can get all notes "
                "from the Notes page in the top navbar (Home → Notes). "
                "Choose your subject and download the required PDFs."
            )
        if any(k in text for k in ["record", "class", "video", "lecture"]):
            return (
                "Recorded classes are available on the Recorded Classes page. "
                "Click ‘Recorded Classes’ in the navbar to watch previous sessions."
            )
        if "exam" in text or "test" in text:
            return (
                "For exam prep, first check the Important Questions and Syllabus "
                "sections on the home/dashboard. Then revise notes and previous papers."
            )
        return (
            "I am the Vision study assistant in offline mode. "
            "Use the Notes, Recorded Classes and Announcements pages from the navbar "
            "for materials, and use the Chat page (Help room) to ask admins or mentors."
        )

    # SkillHub bot fallback
    if any(k in text for k in ["project", "mini project", "final year"]):
        return (
            "For projects, start with a small idea in your strongest subject, "
            "then search for sample GitHub projects and try to rebuild them step by step."
        )
    if any(k in text for k in ["skill", "learn", "course"]):
        return (
            "Pick one core skill (like Python, Java or DSA) and practice it daily "
            "for at least 30–60 minutes using free platforms like YouTube and LeetCode."
        )
    if any(k in text for k in ["intern", "job", "career"]):
        return (
            "For internships and jobs, build 2–3 small projects, upload them to GitHub, "
            "and keep your resume simple with clear skills and links to your work."
        )
    return (
        "I am the SkillHub assistant in offline mode. I can give only simple guidance now. "
        "Focus on one skill at a time, build small projects, and ask seniors/mentors "
        "in the Chat page for more specific help."
    )


# OpenAI-powered chatbots
def _call_openai_chat(system_prompt: str, user_message: str) -> str:
    """Helper to call the OpenAI chat completions API with a given system prompt."""
    try:
        response = openai_client.chat.completions.create(
            model="gpt-4.1-mini",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message},
            ],
            temperature=0.5,
            max_tokens=400,
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        print(f"OpenAI error: {e}")
        return "Sorry, I could not reach the AI assistant right now."


@app.route('/api/chatbot/vision', methods=['POST'])
def chatbot_vision():
    data = request.get_json() or {}
    message = data.get('message', '').strip()
    if not message:
        return jsonify({'error': 'Message is required'}), 400

    system_prompt = (
        "You are the Vision Klhab Official Y25 study assistant. "
        "Help students with notes, exams, recorded classes, and subject doubts. "
        "Be concise, friendly, and focus on academic support for Vision Klhab students."
    )
    if openai_client is None:
        reply = _offline_chat_response("vision", message)
    else:
        reply = _call_openai_chat(system_prompt, message)
    return jsonify({'reply': reply})


@app.route('/api/chatbot/skillhub', methods=['POST'])
def chatbot_skillhub():
    data = request.get_json() or {}
    message = data.get('message', '').strip()
    if not message:
        return jsonify({'error': 'Message is required'}), 400

    system_prompt = (
        "You are the SkillHub career and skills assistant for Vision Klhab. "
        "Guide students on skills, projects, coding practice, internships, and careers. "
        "Give practical, step-by-step suggestions and keep answers short and motivating."
    )
    if openai_client is None:
        reply = _offline_chat_response("skillhub", message)
    else:
        reply = _call_openai_chat(system_prompt, message)
    return jsonify({'reply': reply})

if __name__ == '__main__':
    # Use PORT env var for platforms like Cloud Run; default to 8080
    port = int(os.environ.get('PORT', 8080))
    debug_mode = os.environ.get('FLASK_DEBUG', 'false').lower() == 'true'
    socketio.run(app, debug=debug_mode, host='0.0.0.0', port=port)
