# Vision Klab Official Y25

A comprehensive educational platform for Vision Klab with advanced features for learning, collaboration, and content management.

## ✨ Features

### Core Features
- 📚 **Notes & Resources**: Upload, download, and manage study materials with categories
- 🎥 **Recorded Classes**: Video library for accessing recorded lectures with playback
- 💬 **Live Chat**: Real-time chat with multiple rooms for collaboration

### New Advanced Features
- 🔐 **User Authentication**: Secure login/register system with password hashing
- 👤 **User Profiles**: Personal profiles with stats and activity tracking
- ⭐ **Favorites/Bookmarks**: Save your favorite notes and videos
- 💬 **Comments & Ratings**: Rate and comment on notes and videos
- 👨‍💼 **Admin Dashboard**: Comprehensive admin panel for managing content and users
- 📢 **Announcements**: Admin-controlled announcements banner
- 🌙 **Dark Mode**: Toggle between light and dark themes
- 🔔 **Toast Notifications**: Beautiful notifications for user actions
- 🎨 **Modern UI**: Clean, responsive design that works on all devices

## Tech Stack

### Frontend
- HTML5
- CSS3
- JavaScript (Vanilla JS)

### Backend
- Flask (Python web framework)
- Flask-SocketIO (Real-time communication)
- Flask-CORS (Cross-origin resource sharing)

### Database
- MongoDB

## Prerequisites

Before running this application, make sure you have:

1. **Python 3.8+** installed
2. **MongoDB** installed and running
3. **pip** (Python package manager)

## Installation

### 1. Clone the repository or navigate to the project directory

```bash
cd VISION
```

### 2. Create a virtual environment (recommended)

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# macOS/Linux
python3 -m venv venv
source venv/bin/activate
```

### 3. Install Python dependencies

```bash
pip install -r requirements.txt
```

### 4. Install and start MongoDB

#### Windows
- Download MongoDB Community Server from [mongodb.com](https://www.mongodb.com/try/download/community)
- Install and start the MongoDB service

#### macOS
```bash
brew install mongodb-community
brew services start mongodb-community
```

#### Linux
```bash
sudo apt-get install mongodb
sudo systemctl start mongodb
```

### 5. Create required directories

The application will automatically create these, but you can create them manually:

```bash
mkdir -p uploads/notes
mkdir -p uploads/videos
```

## Configuration

### Environment Variables (Optional)

You can set these environment variables for production:

```bash
export SECRET_KEY="your-super-secret-key"
export MONGO_URI="mongodb://localhost:27017/vision_klab"
```

## Running the Application

### Development Mode

```bash
python app.py
```

The application will start on `http://localhost:5000`

### Production Mode

For production deployment, use a production WSGI server like Gunicorn:

```bash
pip install gunicorn eventlet
gunicorn --worker-class eventlet -w 1 app:app --bind 0.0.0.0:5000
```

## Usage

### Accessing the Website

1. Open your browser and navigate to `http://localhost:5000`
2. You'll see the home page with links to all features

### Uploading Notes

1. Go to "Notes & Resources" page
2. Click "+ Upload Note" button
3. Fill in the title, description, category, and select a file
4. Click "Upload"

### Uploading Videos

1. Go to "Recorded Classes" page
2. Click "+ Upload Video" button
3. Fill in the title, description, subject, and select a video file
4. Click "Upload" (large files may take time to upload)

### Using Chat

1. Go to "Chat" page
2. Enter your name when prompted
3. Select a chat room from the sidebar
4. Start chatting with other users in real-time

## Project Structure

```
VISION/
├── app.py                 # Main Flask application
├── config.py              # Configuration settings
├── requirements.txt       # Python dependencies
├── templates/             # HTML templates
│   ├── index.html        # Home page
│   ├── notes.html        # Notes & Resources page
│   ├── videos.html       # Recorded Classes page
│   └── chat.html         # Chat page
├── static/               # Static files
│   ├── css/
│   │   └── style.css    # Main stylesheet
│   └── js/
│       ├── main.js      # Home page JavaScript
│       ├── notes.js     # Notes page JavaScript
│       ├── videos.js    # Videos page JavaScript
│       └── chat.js      # Chat page JavaScript
└── uploads/             # Uploaded files
    ├── notes/           # Uploaded notes
    └── videos/          # Uploaded videos
```

## MongoDB Collections

The application uses three main collections:

1. **notes**: Stores note metadata and file information
2. **videos**: Stores video metadata and file information
3. **chat**: Stores chat message history

## API Endpoints

### Notes
- `GET /api/notes` - Get all notes
- `POST /api/notes` - Upload a new note
- `DELETE /api/notes/<id>` - Delete a note

### Videos
- `GET /api/videos` - Get all videos
- `POST /api/videos` - Upload a new video
- `DELETE /api/videos/<id>` - Delete a video

### Chat
- `GET /api/chat/history/<room>` - Get chat history for a room

### WebSocket Events
- `connect` - Client connects to server
- `disconnect` - Client disconnects
- `join` - Join a chat room
- `leave` - Leave a chat room
- `send_message` - Send a message
- `message` - Receive a message

## Troubleshooting

### MongoDB Connection Error

If you see a MongoDB connection error:
1. Make sure MongoDB is running: `mongosh` (should connect)
2. Check if MongoDB is using the default port 27017
3. Update the connection string in `app.py` if using a different port

### Port Already in Use

If port 5000 is already in use:
1. Find and kill the process using the port
2. Or change the port in `app.py`: `socketio.run(app, port=5001)`

### Upload Fails

If uploads fail:
1. Check file size (max 100MB)
2. Ensure `uploads/notes` and `uploads/videos` directories exist
3. Check file permissions

## Security Notes

⚠️ **Important for Production:**

1. Change the `SECRET_KEY` in `config.py`
2. Use environment variables for sensitive data
3. Set up proper authentication and authorization
4. Use HTTPS in production
5. Implement file upload validation
6. Set up proper CORS policies
7. Add rate limiting

## Future Enhancements

- [ ] User authentication and authorization
- [ ] Admin dashboard
- [ ] Search functionality with filters
- [ ] Video streaming optimization
- [ ] Email notifications
- [ ] Comments and ratings system
- [ ] User profiles
- [ ] Mobile app

## Contributing

Feel free to contribute to this project! Please create a pull request with your changes.

## License

This project is created for Vision Klab Official Y25.

## Support

For issues or questions, please contact the Vision Klab team.

---

Built with ❤️ for Vision Klab Official Y25
